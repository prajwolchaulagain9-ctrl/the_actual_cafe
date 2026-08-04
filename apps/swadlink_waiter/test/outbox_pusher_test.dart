import 'dart:async';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
// `pushOutboxEntry` moved from swadlink_waiter/providers.dart into
// swadlink_core (src/offline/outbox_pusher.dart) so the desktop app shares one
// copy — two implementations of the function that decides whether a settled
// bill may be deleted would be two chances to lose a customer's money.
// These tests still guard it, and now cover both apps.
import 'package:swadlink_core/swadlink_core.dart';

/// Tests for [pushOutboxEntry] — the function whose failure mode is a customer
/// charged with no server record.
///
/// This file exists because the shell's first pusher returned
/// `SyncOutcome.accepted` for settlements it never sent. `flutter analyze` was
/// clean, ten other tests passed, and SyncEngine would have deleted every
/// offline bill on the next drain. The only thing that catches that is asserting
/// what actually reached the wire.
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
  final t0 = DateTime.utc(2026, 8, 2, 10);

  /// Builds an ApiClient wired to a scripted adapter, returning both so a test
  /// can assert on the calls that were actually made.
  ({ApiClient api, _FakeAdapter adapter}) client(
    Future<ResponseBody> Function(RequestOptions) handler,
  ) {
    final adapter = _FakeAdapter(handler);
    final dio = Dio();
    dio.httpClientAdapter = adapter;
    final api = ApiClient(
      baseUrl: 'http://localhost:3000/api/v1',
      tokenStore: InMemoryTokenStore(),
      dio: dio,
    );
    return (api: api, adapter: adapter);
  }

  OutboxEntry settle({
    String id = 'pay-1',
    String? orderId = 'srv-order-1',
    String? serverOrderId,
  }) =>
      OutboxEntry(
        id: id,
        kind: OutboxKind.settleOrder,
        idempotencyKey: 'D1-pay-$id',
        payload: const {
          'payment_method': 'cash',
          'client_payment_id': 'D1-pay-pay-1',
          'offline_bill_number': 'B20260802-D1-001',
        },
        createdAt: t0,
        orderId: orderId,
        serverOrderId: serverOrderId,
        billNumber: 'B20260802-D1-001',
      );

  group('settlement', () {
    test('actually POSTs to /orders/<id>/pay before reporting accepted', () async {
      // THE regression test. A pusher that returns `accepted` without sending
      // makes SyncEngine delete a paid bill.
      final c = client((_) async => _json('{"id":"srv-order-1"}', 200));

      final outcome = await pushOutboxEntry(
        entry: settle(),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.accepted);
      expect(c.adapter.calls, ['POST /orders/srv-order-1/pay'],
          reason: 'accepted must mean the request was really made');
    });

    test('forwards the idempotency key and offline bill number', () async {
      // client_payment_id is what stops a replay double-charging khata;
      // offline_bill_number is what keeps paper and database in agreement.
      Map<String, dynamic>? sent;
      final c = client((options) async {
        sent = options.data as Map<String, dynamic>;
        return _json('{"id":"srv-order-1"}', 200);
      });

      await pushOutboxEntry(
        entry: settle(),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(sent!['client_payment_id'], 'D1-pay-pay-1');
      expect(sent!['offline_bill_number'], 'B20260802-D1-001');
      expect(sent!['payment_method'], 'cash');
    });

    test('a 500 retries rather than dropping the bill', () async {
      final c = client((_) async => _json('{"error":"boom"}', 500));

      final outcome = await pushOutboxEntry(
        entry: settle(),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.retry);
    });

    test('a 422 parks rather than retrying forever', () async {
      // A permanently invalid settlement must not block every bill behind it,
      // but must never be silently discarded either.
      final c = client((_) async => _json('{"error":"invalid"}', 422));

      final outcome = await pushOutboxEntry(
        entry: settle(),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.park);
    });

    test('a transport failure retries', () async {
      final c = client((options) async =>
          throw DioException.connectionError(
            requestOptions: options,
            reason: 'no route to host',
          ));

      final outcome = await pushOutboxEntry(
        entry: settle(),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.retry);
    });

    test('an unroutable settlement parks and sends nothing', () async {
      // No order id at all: there is no URL to POST to. Parking keeps the row
      // for a human; returning accepted would delete a paid bill.
      final c = client((_) async => _json('{}', 200));

      final outcome = await pushOutboxEntry(
        entry: settle(orderId: null),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.park);
      expect(c.adapter.calls, isEmpty);
    });

    test('prefers the learned server id over the local one', () async {
      final c = client((_) async => _json('{"id":"srv-9"}', 200));

      await pushOutboxEntry(
        entry: settle(orderId: 'local-abc', serverOrderId: 'srv-9'),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(c.adapter.calls, ['POST /orders/srv-9/pay'],
          reason: 'posting to the local id would 404 forever');
    });
  });

  group('order creation', () {
    test('POSTs /orders and reports accepted', () async {
      final c = client((_) async => _json('{"id":"srv-new"}', 201));

      final outcome = await pushOutboxEntry(
        entry: OutboxEntry(
          id: 'local-1',
          kind: OutboxKind.createOrder,
          idempotencyKey: 'D1-ord-local-1',
          payload: const {'order_type': 'dine_in', 'client_order_id': 'D1-ord-local-1'},
          createdAt: t0,
          orderId: 'local-1',
        ),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.accepted);
      expect(c.adapter.calls, ['POST /orders']);
    });

    test('teaches the queued settlement its server order id', () async {
      // The offline sequence: create and settle are both queued against a
      // device-local id. Once the create syncs, the settle behind it must be
      // rewritten to the server's id or it will POST to /orders/local-1/pay
      // and 404 until it is parked — losing the bill.
      final store = InMemoryOutboxStore();
      final create = OutboxEntry(
        id: 'local-1',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'D1-ord-local-1',
        payload: const {'order_type': 'dine_in'},
        createdAt: t0,
        orderId: 'local-1',
      );
      await store.add(create);
      await store.add(settle(id: 'pay-1', orderId: 'local-1'));

      final c = client((_) async => _json('{"id":"srv-777"}', 201));
      await pushOutboxEntry(entry: create, api: c.api, store: store);

      final queuedSettle =
          (await store.pending()).firstWhere((e) => e.id == 'pay-1');
      expect(queuedSettle.serverOrderId, 'srv-777');
    });

    test('a 409 duplicate parks instead of looping', () async {
      final c = client((_) async => _json('{"error":"duplicate"}', 409));

      final outcome = await pushOutboxEntry(
        entry: OutboxEntry(
          id: 'local-2',
          kind: OutboxKind.createOrder,
          idempotencyKey: 'D1-ord-local-2',
          payload: const {},
          createdAt: t0,
          orderId: 'local-2',
        ),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.park);
    });
  });

  group('status updates', () {
    test('order status PATCHes the right path', () async {
      final c = client((_) async => _json('{"id":"srv-1"}', 200));

      final outcome = await pushOutboxEntry(
        entry: OutboxEntry(
          id: 'st-1',
          kind: OutboxKind.updateOrderStatus,
          idempotencyKey: 'D1-st-1',
          payload: const {'status': 'served'},
          createdAt: t0,
          orderId: 'srv-1',
        ),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.accepted);
      expect(c.adapter.calls, ['PATCH /orders/srv-1/status']);
    });

    test('item status without an item id parks rather than guessing', () async {
      final c = client((_) async => _json('{}', 200));

      final outcome = await pushOutboxEntry(
        entry: OutboxEntry(
          id: 'it-1',
          kind: OutboxKind.updateItemStatus,
          idempotencyKey: 'D1-it-1',
          payload: const {'status': 'ready'},
          createdAt: t0,
          orderId: 'srv-1',
        ),
        api: c.api,
        store: InMemoryOutboxStore(),
      );

      expect(outcome, SyncOutcome.park);
      expect(c.adapter.calls, isEmpty);
    });
  });
}
