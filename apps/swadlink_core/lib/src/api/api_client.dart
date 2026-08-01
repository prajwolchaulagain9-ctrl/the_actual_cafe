import 'dart:async';

import 'package:dio/dio.dart';

import 'api_exception.dart';
import 'token_store.dart';

/// HTTP client for the SwadLink Next.js backend.
///
/// Ports the interceptor behaviour of `frontend/lib/api.ts`, with one deliberate
/// difference: the web client relies on HttpOnly cookies and only sends a CSRF
/// header, whereas the apps have no cookie jar and use pure `Authorization:
/// Bearer`. That works because `/auth/login` and `/auth/staff-login` return both
/// tokens in the JSON body, and no route verifies the CSRF header server-side.
class ApiClient {
  ApiClient({
    required String baseUrl,
    required TokenStore tokenStore,
    Dio? dio,
    this.onSessionExpired,
  })  : _tokens = tokenStore,
        _dio = dio ?? Dio() {
    _dio.options
      ..baseUrl = _normaliseBaseUrl(baseUrl)
      ..connectTimeout = const Duration(seconds: 15)
      ..receiveTimeout = const Duration(seconds: 30)
      ..sendTimeout = const Duration(seconds: 30)
      ..headers.addAll({'Content-Type': 'application/json'})
      // Handle every status ourselves so a 401 can be retried transparently
      // instead of arriving as an exception mid-interceptor.
      ..validateStatus = (_) => true;

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: _attachHeaders,
        onError: (e, handler) => handler.reject(e),
      ),
    );
  }

  final Dio _dio;
  final TokenStore _tokens;

  /// Invoked when the refresh token is rejected and the user must log in again.
  /// Mirrors the `session_expired` window event the web app dispatches.
  final void Function()? onSessionExpired;

  /// The in-flight refresh, if any.
  ///
  /// This is the single-flight guard: ten concurrent 401s (a POS screen firing
  /// menu, tables and orders at once) must trigger exactly ONE refresh, not ten.
  /// Ten would rotate the refresh token ten times, and the server treats a
  /// reused refresh token as theft — it wipes the session and forces re-login
  /// (see `TOKEN_REUSE` in `app/api/auth/refresh/route.ts`).
  Future<bool>? _refreshInFlight;

  Dio get raw => _dio;

  /// The API is mounted at `/api/v1`, which `next.config.mjs` rewrites to
  /// `/api/*`. Accepts a bare origin or a full API URL.
  static String _normaliseBaseUrl(String url) {
    var trimmed = url.trim();
    while (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    return trimmed.endsWith('/api/v1') ? trimmed : '$trimmed/api/v1';
  }

  Future<void> _attachHeaders(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await _tokens.readAccessToken();
    if (token != null && token.isNotEmpty) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    // Brand-level users act on one branch at a time; the server validates the
    // header against the user's brand in `resolveBranchId`.
    final branch = await _tokens.readActiveBranchId();
    if (branch != null && branch.isNotEmpty) {
      options.headers['X-Branch-Id'] = branch;
    }
    handler.next(options);
  }

  Future<Response<dynamic>> _send(
    String method,
    String path, {
    Object? data,
    Map<String, dynamic>? query,
    bool allowRetry = true,
  }) async {
    // `validateStatus` lets every HTTP status through as a normal response, but
    // a genuine transport failure (no wifi, DNS, TLS) still throws. Normalising
    // it here matters: the offline engine keys on ApiException.isNetworkFailure
    // to decide whether to queue a mutation, and a raw DioException escaping to
    // callers would break offline billing.
    final Response<dynamic> response;
    try {
      response = await _dio.request<dynamic>(
        path,
        data: data,
        queryParameters: query,
        options: Options(method: method),
      );
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }

    // Auth endpoints are excluded from the refresh dance: a 401 from /auth/login
    // means bad credentials, and retrying /auth/refresh after a 401 would loop.
    if (response.statusCode == 401 && allowRetry && !_isAuthPath(path)) {
      final refreshed = await _refreshOnce();
      if (refreshed) {
        return _send(method, path, data: data, query: query, allowRetry: false);
      }
    }

    return response;
  }

  static bool _isAuthPath(String path) {
    const excluded = [
      '/auth/login',
      '/auth/staff-login',
      '/auth/register',
      '/auth/register-customer',
      '/auth/refresh',
      '/auth/logout',
      '/auth/me',
      '/auth/setup-password',
      '/auth/google',
    ];
    return excluded.any(path.startsWith);
  }

  /// Refreshes the token pair, coalescing concurrent callers onto one request.
  Future<bool> _refreshOnce() {
    final existing = _refreshInFlight;
    if (existing != null) return existing;

    final future = _performRefresh();
    _refreshInFlight = future;
    // Clear the guard however it settles, so a later 401 can refresh again.
    future.whenComplete(() => _refreshInFlight = null);
    return future;
  }

  Future<bool> _performRefresh() async {
    final refreshToken = await _tokens.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) {
      await _handleSessionExpired();
      return false;
    }

    try {
      // Bypasses _send so it can never recurse into another refresh.
      final res = await _dio.post<dynamic>(
        '/auth/refresh',
        data: {'refresh_token': refreshToken},
        options: Options(method: 'POST', headers: const {}),
      );

      final body = res.data;
      if (res.statusCode == 200 && body is Map) {
        final access = body['access_token'] as String?;
        final refresh = body['refresh_token'] as String?;
        if (access != null && refresh != null) {
          await _tokens.writeTokens(accessToken: access, refreshToken: refresh);
          return true;
        }
      }
    } on DioException {
      // A refresh that fails for transport reasons must NOT clear the session:
      // a waiter walking through a dead-signal corridor would be logged out.
      return false;
    }

    await _handleSessionExpired();
    return false;
  }

  Future<void> _handleSessionExpired() async {
    await _tokens.clear();
    onSessionExpired?.call();
  }

  /// Unwraps a response into a decoded body, or throws [ApiException].
  T _unwrap<T>(Response<dynamic> res, T Function(dynamic body) decode) {
    final status = res.statusCode ?? 0;
    if (status >= 200 && status < 300) {
      return decode(res.data);
    }
    throw ApiException.fromDio(
      DioException(
        requestOptions: res.requestOptions,
        response: res,
        type: DioExceptionType.badResponse,
      ),
    );
  }

  Future<Map<String, dynamic>> getJson(
    String path, {
    Map<String, dynamic>? query,
  }) async {
    final res = await _send('GET', path, query: query);
    return _unwrap(res, _asMap);
  }

  Future<List<Map<String, dynamic>>> getList(
    String path, {
    Map<String, dynamic>? query,
    String? envelopeKey,
  }) async {
    final res = await _send('GET', path, query: query);
    return _unwrap(res, (body) => _asList(body, envelopeKey));
  }

  Future<Map<String, dynamic>> postJson(
    String path, {
    Object? body,
    Map<String, dynamic>? query,
  }) async {
    final res = await _send('POST', path, data: body ?? const {}, query: query);
    return _unwrap(res, _asMap);
  }

  Future<Map<String, dynamic>> patchJson(String path, {Object? body}) async {
    final res = await _send('PATCH', path, data: body ?? const {});
    return _unwrap(res, _asMap);
  }

  Future<Map<String, dynamic>> putJson(String path, {Object? body}) async {
    final res = await _send('PUT', path, data: body ?? const {});
    return _unwrap(res, _asMap);
  }

  Future<void> delete(String path) async {
    final res = await _send('DELETE', path);
    _unwrap(res, (_) => null);
  }

  static Map<String, dynamic> _asMap(dynamic body) {
    if (body is Map<String, dynamic>) return body;
    if (body is Map) return Map<String, dynamic>.from(body);
    return <String, dynamic>{};
  }

  /// Extracts a list from either a bare array or a `{ key: [...] }` envelope.
  /// The API uses both shapes: `/menu/items` returns an array, `/orders`
  /// returns `{ orders, total, page, limit }`.
  static List<Map<String, dynamic>> _asList(dynamic body, String? envelopeKey) {
    dynamic target = body;
    if (body is Map<Object?, Object?> && envelopeKey != null) {
      target = body[envelopeKey];
    }
    if (target is! List) return const [];
    return target
        .whereType<Map<Object?, Object?>>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList(growable: false);
  }

  /// Stores the tokens returned by a login response.
  Future<void> adoptSession({
    required String accessToken,
    required String refreshToken,
  }) =>
      _tokens.writeTokens(accessToken: accessToken, refreshToken: refreshToken);

  Future<void> setActiveBranch(String? branchId) =>
      _tokens.writeActiveBranchId(branchId);

  Future<String?> get activeBranchId => _tokens.readActiveBranchId();

  Future<void> clearSession() => _tokens.clear();
}
