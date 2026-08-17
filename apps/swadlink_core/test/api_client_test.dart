import 'dart:async';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// A scriptable Dio adapter so the auth flow can be tested with no server.
class _FakeAdapter implements HttpClientAdapter {
  _FakeAdapter(this.handler);

  final Future<ResponseBody> Function(RequestOptions options) handler;
  final List<String> calls = [];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    calls.add('${options.method} ${options.path}');
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody _json(String body, int status) => ResponseBody.fromString(
      body,
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

void main() {
  test('forced password setup adopts the rotated mobile token pair', () async {
    final store = InMemoryTokenStore();
    await store.writeTokens(
        accessToken: 'old-access', refreshToken: 'old-refresh');
    final dio = Dio();
    dio.httpClientAdapter = _FakeAdapter((options) async {
      expect(options.path, '/auth/setup-password');
      return _json(
        '{"access_token":"new-access","refresh_token":"new-refresh"}',
        200,
      );
    });
    final api = ApiClient(baseUrl: 'http://x', tokenStore: store, dio: dio);

    await AuthService(api).setupPassword(newPassword: 'Stronger-pass-42');

    expect(await store.readAccessToken(), 'new-access');
    expect(await store.readRefreshToken(), 'new-refresh');
  });

  group('base URL normalisation', () {
    // next.config.mjs rewrites /api/v1/:path* -> /api/:path*, so the client must
    // target /api/v1 exactly like the web app does.
    test('appends /api/v1 to a bare origin', () {
      final c = ApiClient(
        baseUrl: 'https://swadlink.com',
        tokenStore: InMemoryTokenStore(),
      );
      expect(c.raw.options.baseUrl, 'https://swadlink.com/api/v1');
    });

    test('does not double up when already present', () {
      final c = ApiClient(
        baseUrl: 'https://swadlink.com/api/v1',
        tokenStore: InMemoryTokenStore(),
      );
      expect(c.raw.options.baseUrl, 'https://swadlink.com/api/v1');
    });

    test('tolerates trailing slashes', () {
      final c = ApiClient(
        baseUrl: 'http://localhost:3000///',
        tokenStore: InMemoryTokenStore(),
      );
      expect(c.raw.options.baseUrl, 'http://localhost:3000/api/v1');
    });
  });

  group('request headers', () {
    test('attaches the bearer token and branch header', () async {
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'acc-1', refreshToken: 'ref-1');
      await store.writeActiveBranchId('branch-42');

      final captured = <RequestOptions>[];
      final dio = Dio();
      final adapter = _FakeAdapter((o) async {
        captured.add(o);
        return _json('{"ok":true}', 200);
      });
      dio.httpClientAdapter = adapter;

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: store,
        dio: dio,
      );
      await client.getJson('/orders');

      expect(captured.single.headers['Authorization'], 'Bearer acc-1');
      expect(captured.single.headers['X-Branch-Id'], 'branch-42');
    });

    test('omits the auth header when there is no token', () async {
      final captured = <RequestOptions>[];
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        captured.add(o);
        return _json('{}', 200);
      });

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: InMemoryTokenStore(),
        dio: dio,
      );
      await client.getJson('/cafe/public-menu');

      expect(captured.single.headers.containsKey('Authorization'), isFalse);
      expect(captured.single.headers.containsKey('X-Branch-Id'), isFalse);
    });
  });

  group('single-flight token refresh', () {
    test('ten concurrent 401s trigger exactly ONE refresh', () async {
      // This is the load-bearing test of the whole auth layer. The server
      // rotates the refresh token on every use and treats a reused one as
      // theft — it wipes the session (TOKEN_REUSE in auth/refresh/route.ts).
      // Ten parallel refreshes would therefore log the user out. A POS screen
      // firing menu + tables + orders + customers at once makes this routine.
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'expired', refreshToken: 'ref-1');

      var refreshCalls = 0;
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        if (o.path == '/auth/refresh') {
          refreshCalls++;
          // Real latency is what makes the race observable.
          await Future<void>.delayed(const Duration(milliseconds: 60));
          return _json('{"access_token":"new","refresh_token":"ref-2"}', 200);
        }
        final auth = o.headers['Authorization'];
        if (auth == 'Bearer expired')
          return _json(
              '{"error":{"code":"NOT_AUTHENTICATED","message":"expired"}}',
              401);
        return _json('{"ok":true}', 200);
      });

      final client =
          ApiClient(baseUrl: 'http://x', tokenStore: store, dio: dio);

      final results = await Future.wait(
        List.generate(10, (i) => client.getJson('/orders?p=$i')),
      );

      expect(refreshCalls, 1, reason: 'concurrent 401s must coalesce');
      expect(results.length, 10);
      expect(results.every((r) => r['ok'] == true), isTrue,
          reason: 'every request should succeed after the shared refresh');
      expect(await store.readAccessToken(), 'new');
      expect(await store.readRefreshToken(), 'ref-2');
    });

    test('a later 401 can refresh again', () async {
      // The guard must clear after settling, or the session could never recover
      // from a second expiry during a long shift.
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'stale', refreshToken: 'r1');

      var refreshCalls = 0;
      var generation = 1;
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        if (o.path == '/auth/refresh') {
          refreshCalls++;
          generation++;
          return _json(
              '{"access_token":"e$generation","refresh_token":"r$generation"}',
              200);
        }
        final auth = o.headers['Authorization'] as String?;
        // Only the newest token is accepted.
        if (auth == 'Bearer e$generation') return _json('{"ok":true}', 200);
        return _json(
            '{"error":{"code":"NOT_AUTHENTICATED","message":"x"}}', 401);
      });

      final client =
          ApiClient(baseUrl: 'http://x', tokenStore: store, dio: dio);
      await client.getJson('/orders');
      expect(refreshCalls, 1);

      // Force the stored token stale again.
      await store.writeTokens(
          accessToken: 'stale', refreshToken: 'r$generation');
      await client.getJson('/tables');
      expect(refreshCalls, 2);
    });

    test('retries the original request only once', () async {
      // A server that keeps returning 401 even after a successful refresh must
      // not cause an infinite retry loop.
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'a', refreshToken: 'r');

      var orderCalls = 0;
      var refreshCalls = 0;
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        if (o.path == '/auth/refresh') {
          refreshCalls++;
          return _json('{"access_token":"a2","refresh_token":"r2"}', 200);
        }
        orderCalls++;
        return _json(
            '{"error":{"code":"NOT_AUTHENTICATED","message":"x"}}', 401);
      });

      final client =
          ApiClient(baseUrl: 'http://x', tokenStore: store, dio: dio);
      await expectLater(
        client.getJson('/orders'),
        throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', 401)),
      );
      expect(refreshCalls, 1);
      expect(orderCalls, 2, reason: 'original attempt plus exactly one retry');
    });

    test('a valid token does NOT trigger a refresh', () async {
      // Guards against the vacuous pass: an earlier version of the "later 401"
      // fixture seeded a token the fake accepted, so refresh never ran and the
      // test proved nothing. Asserting the negative keeps that honest.
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'good', refreshToken: 'r');

      var refreshCalls = 0;
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        if (o.path == '/auth/refresh') {
          refreshCalls++;
          return _json('{"access_token":"x","refresh_token":"y"}', 200);
        }
        return o.headers['Authorization'] == 'Bearer good'
            ? _json('{"ok":true}', 200)
            : _json(
                '{"error":{"code":"NOT_AUTHENTICATED","message":"x"}}', 401);
      });

      final client =
          ApiClient(baseUrl: 'http://x', tokenStore: store, dio: dio);
      final res = await client.getJson('/orders');

      expect(res['ok'], isTrue);
      expect(refreshCalls, 0, reason: 'a working token must not be rotated');
      expect(await store.readAccessToken(), 'good', reason: 'token untouched');
    });

    test('a transport failure surfaces as ApiException, not DioException',
        () async {
      // The offline engine catches ApiException and queues the mutation. A raw
      // DioException escaping here would crash the caller instead of queueing,
      // which is the difference between offline billing working and not.
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'a', refreshToken: 'r');

      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) {
        throw DioException(
          requestOptions: o,
          type: DioExceptionType.connectionError,
        );
      });

      final client =
          ApiClient(baseUrl: 'http://x', tokenStore: store, dio: dio);

      await expectLater(
        client.postJson('/orders', body: const {'order_type': 'takeaway'}),
        throwsA(
          isA<ApiException>()
              .having((e) => e.isNetworkFailure, 'isNetworkFailure', isTrue)
              .having((e) => e.isRetryable, 'isRetryable', isTrue),
        ),
      );
      // Specifically NOT a DioException.
      await expectLater(
        client.getJson('/orders'),
        throwsA(isNot(isA<DioException>())),
      );
    });

    test('a timeout also normalises to a retryable ApiException', () async {
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) {
        throw DioException(
          requestOptions: o,
          type: DioExceptionType.receiveTimeout,
        );
      });

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: InMemoryTokenStore(),
        dio: dio,
      );

      await expectLater(
        client.getJson('/reports/summary'),
        throwsA(isA<ApiException>()
            .having((e) => e.code, 'code', 'TIMEOUT')
            .having((e) => e.isRetryable, 'isRetryable', isTrue)),
      );
    });

    test('auth endpoints never trigger a refresh', () async {
      // A 401 from /auth/login means wrong password, not an expired session.
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'a', refreshToken: 'r');

      var refreshCalls = 0;
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        if (o.path == '/auth/refresh') {
          refreshCalls++;
          return _json('{}', 200);
        }
        return _json(
            '{"error":{"code":"INVALID_CREDENTIALS","message":"Invalid email or password."}}',
            401);
      });

      final client =
          ApiClient(baseUrl: 'http://x', tokenStore: store, dio: dio);
      await expectLater(
        client.postJson('/auth/login',
            body: {'email': 'a@b.c', 'password': 'wrong'}),
        throwsA(isA<ApiException>()
            .having((e) => e.code, 'code', 'INVALID_CREDENTIALS')
            .having((e) => e.message, 'message', 'Invalid email or password.')),
      );
      expect(refreshCalls, 0);
    });

    test('a network failure during refresh does NOT clear the session',
        () async {
      // A waiter walking through a dead-signal corridor must not be logged out.
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'a', refreshToken: 'r');
      var expiredCalls = 0;

      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        if (o.path == '/auth/refresh') {
          throw DioException(
            requestOptions: o,
            type: DioExceptionType.connectionError,
          );
        }
        return _json(
            '{"error":{"code":"NOT_AUTHENTICATED","message":"x"}}', 401);
      });

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: store,
        dio: dio,
        onSessionExpired: () => expiredCalls++,
      );

      await expectLater(
          client.getJson('/orders'), throwsA(isA<ApiException>()));
      expect(expiredCalls, 0,
          reason: 'transport failure is not an expired session');
      expect(await store.readRefreshToken(), 'r',
          reason: 'tokens must survive');
    });

    test('a rejected refresh token clears the session once', () async {
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'a', refreshToken: 'stolen');
      var expiredCalls = 0;

      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        if (o.path == '/auth/refresh') {
          return _json(
              '{"error":{"code":"TOKEN_REUSE","message":"Security alert: please log in again."}}',
              401);
        }
        return _json(
            '{"error":{"code":"NOT_AUTHENTICATED","message":"x"}}', 401);
      });

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: store,
        dio: dio,
        onSessionExpired: () => expiredCalls++,
      );

      await expectLater(
          client.getJson('/orders'), throwsA(isA<ApiException>()));
      expect(expiredCalls, 1);
      expect(await store.readAccessToken(), isNull);
    });

    test('no refresh token at all expires immediately without a request',
        () async {
      final store = InMemoryTokenStore();
      await store.writeTokens(accessToken: 'a', refreshToken: '');
      var expiredCalls = 0;

      final dio = Dio();
      final adapter = _FakeAdapter((o) async =>
          _json('{"error":{"code":"NOT_AUTHENTICATED","message":"x"}}', 401));
      dio.httpClientAdapter = adapter;

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: store,
        dio: dio,
        onSessionExpired: () => expiredCalls++,
      );

      await expectLater(
          client.getJson('/orders'), throwsA(isA<ApiException>()));
      expect(expiredCalls, 1);
      expect(adapter.calls.where((c) => c.contains('refresh')), isEmpty);
    });
  });

  group('error normalisation', () {
    test('unwraps the server {error:{code,message}} envelope', () async {
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async => _json(
          '{"error":{"code":"FEATURE_LOCKED","message":"This feature requires an upgraded plan."}}',
          403));

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: InMemoryTokenStore(),
        dio: dio,
      );

      try {
        await client.getJson('/reports/summary');
        fail('should have thrown');
      } on ApiException catch (e) {
        expect(e.code, 'FEATURE_LOCKED');
        expect(e.isFeatureLocked, isTrue);
        expect(e.isForbidden, isTrue);
        expect(e.message, 'This feature requires an upgraded plan.');
      }
    });

    test('classifies a connection error as retryable and network', () async {
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async {
        throw DioException(
            requestOptions: o, type: DioExceptionType.connectionError);
      });

      final client = ApiClient(
        baseUrl: 'http://x',
        tokenStore: InMemoryTokenStore(),
        dio: dio,
      );

      try {
        await client.postJson('/orders', body: const {});
        fail('should have thrown');
      } on ApiException catch (e) {
        // This is the signal the offline engine keys on to queue a mutation.
        expect(e.isNetworkFailure, isTrue);
        expect(e.isRetryable, isTrue);
      }
    });

    test('429 is retryable, 422 is not', () async {
      Future<ApiException> hit(int status, String body) async {
        final dio = Dio();
        dio.httpClientAdapter = _FakeAdapter((o) async => _json(body, status));
        final client = ApiClient(
          baseUrl: 'http://x',
          tokenStore: InMemoryTokenStore(),
          dio: dio,
        );
        try {
          await client.postJson('/orders');
          fail('should have thrown');
        } on ApiException catch (e) {
          return e;
        }
      }

      final rate = await hit(
          429, '{"error":{"code":"RATE_LIMITED","message":"slow down"}}');
      expect(rate.isRateLimited, isTrue);
      expect(rate.isRetryable, isTrue);

      final invalid = await hit(
          422, '{"error":{"code":"VALIDATION_ERROR","message":"bad input"}}');
      expect(invalid.isRetryable, isFalse);

      final server = await hit(
          500, '{"error":{"code":"INTERNAL_ERROR","message":"boom"}}');
      expect(server.isRetryable, isTrue);
    });
  });

  group('list envelope handling', () {
    test('reads a bare array', () async {
      final dio = Dio();
      dio.httpClientAdapter =
          _FakeAdapter((o) async => _json('[{"id":"a"},{"id":"b"}]', 200));
      final client = ApiClient(
          baseUrl: 'http://x', tokenStore: InMemoryTokenStore(), dio: dio);
      final rows = await client.getList('/menu/items');
      expect(rows.length, 2);
    });

    test('reads a keyed envelope, as /orders returns', () async {
      final dio = Dio();
      dio.httpClientAdapter = _FakeAdapter((o) async =>
          _json('{"orders":[{"id":"a"}],"total":1,"page":1,"limit":20}', 200));
      final client = ApiClient(
          baseUrl: 'http://x', tokenStore: InMemoryTokenStore(), dio: dio);
      final rows = await client.getList('/orders', envelopeKey: 'orders');
      expect(rows.length, 1);
      expect(rows.first['id'], 'a');
    });

    test('an unexpected shape yields an empty list rather than throwing',
        () async {
      final dio = Dio();
      dio.httpClientAdapter =
          _FakeAdapter((o) async => _json('{"unexpected":true}', 200));
      final client = ApiClient(
          baseUrl: 'http://x', tokenStore: InMemoryTokenStore(), dio: dio);
      expect(await client.getList('/orders', envelopeKey: 'orders'), isEmpty);
    });
  });
}
