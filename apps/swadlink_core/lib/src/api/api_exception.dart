import 'package:dio/dio.dart';

/// A failure surfaced to the UI.
///
/// The API returns `{ error: { code, message } }` (see `jsonError` in
/// `frontend/lib/api-utils.ts`). This normalises that shape, plus transport
/// failures, into one type so callers never dig through `DioException`.
class ApiException implements Exception {
  const ApiException({
    required this.code,
    required this.message,
    this.statusCode,
    this.cause,
  });

  /// Server-defined code such as `NOT_AUTHENTICATED`, `FORBIDDEN`,
  /// `FEATURE_LOCKED`, `ALREADY_PAID`, `INVALID_TRANSITION`.
  final String code;

  /// Safe to show a user: the server writes these for staff, not developers.
  final String message;
  final int? statusCode;
  final Object? cause;

  /// The request never reached the server. This is the signal the offline
  /// engine uses to queue a mutation rather than surface an error.
  bool get isNetworkFailure => code == 'NETWORK_ERROR' || code == 'TIMEOUT';

  bool get isUnauthenticated => statusCode == 401;
  bool get isForbidden => statusCode == 403;

  /// The cafe's plan does not include this feature (`requirePlanFeature`).
  bool get isFeatureLocked => code == 'FEATURE_LOCKED';

  /// Rate limited — the caller should back off rather than retry immediately.
  bool get isRateLimited => statusCode == 429;

  /// Whether replaying this request could succeed. Used by the sync engine to
  /// decide between retrying and parking a mutation for manual review.
  bool get isRetryable =>
      isNetworkFailure || isRateLimited || (statusCode != null && statusCode! >= 500);

  factory ApiException.fromDio(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return ApiException(
          code: 'TIMEOUT',
          message: 'The server took too long to respond.',
          cause: e,
        );
      case DioExceptionType.connectionError:
      case DioExceptionType.unknown:
        return ApiException(
          code: 'NETWORK_ERROR',
          message: 'No connection to the server.',
          cause: e,
        );
      case DioExceptionType.cancel:
        return ApiException(code: 'CANCELLED', message: 'Request cancelled.', cause: e);
      case DioExceptionType.badCertificate:
        return ApiException(
          code: 'BAD_CERTIFICATE',
          message: 'The server certificate could not be verified.',
          cause: e,
        );
      case DioExceptionType.badResponse:
        break;
    }

    final status = e.response?.statusCode;
    final data = e.response?.data;

    if (data is Map<Object?, Object?>) {
      final err = data['error'];
      if (err is Map<Object?, Object?>) {
        return ApiException(
          code: (err['code'] as String?) ?? 'UNKNOWN',
          message: (err['message'] as String?) ?? 'Something went wrong.',
          statusCode: status,
          cause: e,
        );
      }
      // Some legacy routes return a bare `detail` string.
      final detail = data['detail'];
      if (detail is String) {
        return ApiException(
          code: 'ERROR',
          message: detail,
          statusCode: status,
          cause: e,
        );
      }
    }

    return ApiException(
      code: 'HTTP_$status',
      message: status == 429
          ? 'Too many attempts. Please wait a moment.'
          : 'Request failed.',
      statusCode: status,
      cause: e,
    );
  }

  @override
  String toString() => 'ApiException($code${statusCode == null ? '' : ' $statusCode'}): $message';
}
