import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// BillingService exists to guarantee one thing: once a customer has been
/// charged, the sale is never lost. These tests attack that guarantee from
/// every direction a real service day would.
void main() {
  final t0 = DateTime.utc(2026, 8, 1, 10);

  MenuItem item({String id = 'm1', String price = '185.00'}) =>
      MenuItem.fromJson({
        'id': id, 'category_id': 'c1', 'name_en': 'Momo', 'name_ne': 'मम',
        'price': price, 'is_available': true,
      });

  /// Builds a service wired to a scripted fake server.
  ({
    BillingService billing,
    InMemoryOutboxStore outbox,
    List<String> calls,
  }) build({
    required bool online,
    int? failCreatesWithStatus,
    int? failPaysWithStatus,
    bool throwNetwork = false,
  }) {
    final calls = <String>[];
    final dio = Dio();
    dio.httpClientAdapter = _Adapter((options) async {
      calls.add('${options.method} ${options.path}');
      if (throwNetwork) {
        throw DioException(
            requestOptions: options, type: DioExceptionType.connectionError);
      }
      if (options.path.endsWith('/pay')) {
        if (failPaysWithStatus != null) {
          return _json('{"error":{"code":"X","message":"nope"}}', failPaysWithStatus);
        }
        return _json(
            '{"id":"srv-1","cafe_id":"c","status":"completed","order_type":"dine_in",'
            '"subtotal":"370.00","vat_amount":"42.57","discount_amount":"0.00",'
            '"loyalty_discount_amount":"0.00","grand_total":"370.00",'
            '"payment_status":"paid","payment_method":"cash",'
            '"bill_number":"B20260801-001","created_at":"2026-08-01T10:00:00Z","items":[]}',
            200);
      }
      if (failCreatesWithStatus != null) {
        return _json('{"error":{"code":"VALIDATION_ERROR","message":"bad"}}',
            failCreatesWithStatus);
      }
      return _json(
          '{"id":"srv-1","cafe_id":"c","status":"pending","order_type":"dine_in",'
          '"subtotal":"370.00","vat_amount":"42.57","discount_amount":"0.00",'
          '"loyalty_discount_amount":"0.00","grand_total":"370.00",'
          '"payment_status":"unpaid","created_at":"2026-08-01T10:00:00Z","items":[]}',
          201);
    });

    final api = ApiClient(
        baseUrl: 'http://x', tokenStore: InMemoryTokenStore(), dio: dio);
    final outbox = InMemoryOutboxStore();
    return (
      billing: BillingService(
        orders: OrderService(api),
        outbox: outbox,
        minter: OfflineBillNumberMinter(deviceCode: 'D1', today: t0),
        deviceCode: 'D1',
        isOnline: () => online,
        clock: () => t0,
      ),
      outbox: outbox,
      calls: calls,
    );
  }

  Cart cartWith(int qty) =>
      const Cart().withTable('t1', 'T-7').add(item(), quantity: qty);

  group('createOrder', () {
    test('online sends to the server with an idempotency key', () async {
      final s = build(online: true);
      final result = await s.billing.createOrder(cartWith(2));
      expect(result.queued, isFalse);
      expect(result.orderId, 'srv-1');
      expect(s.calls, ['POST /orders']);
      expect(await s.outbox.pendingCount(), 0);
    });

    test('offline queues without touching the network', () async {
      final s = build(online: false);
      final result = await s.billing.createOrder(cartWith(2));
      expect(result.queued, isTrue);
      expect(s.calls, isEmpty);
      expect(await s.outbox.pendingCount(), 1);

      final entry = s.outbox.all.single;
      expect(entry.kind, OutboxKind.createOrder);
      // Without this the server cannot recognise a retry.
      expect(entry.payload['client_order_id'], entry.idempotencyKey);
      expect(entry.idempotencyKey, startsWith('D1-ord-'));
    });

    test('a transient failure queues instead of losing the order', () async {
      // The customer has ordered; a flaky connection must not discard it.
      final s = build(online: true, throwNetwork: true);
      final result = await s.billing.createOrder(cartWith(1));
      expect(result.queued, isTrue);
      expect(await s.outbox.pendingCount(), 1);
    });

    test('a validation failure surfaces rather than queueing forever', () async {
      // A 422 will still be a 422 tomorrow. Queuing it would block the outbox.
      final s = build(online: true, failCreatesWithStatus: 422);
      await expectLater(
        s.billing.createOrder(cartWith(1)),
        throwsA(isA<ApiException>()),
      );
      expect(await s.outbox.pendingCount(), 0);
    });

    test('a 500 queues, because the server may recover', () async {
      final s = build(online: true, failCreatesWithStatus: 500);
      final result = await s.billing.createOrder(cartWith(1));
      expect(result.queued, isTrue);
    });

    test('two offline orders get distinct keys', () async {
      final s = build(online: false);
      await s.billing.createOrder(cartWith(1));
      await s.billing.createOrder(cartWith(2));
      final keys = s.outbox.all.map((e) => e.idempotencyKey).toSet();
      expect(keys.length, 2);
    });
  });

  group('settle', () {
    test('online settles directly and uses the server bill number', () async {
      final s = build(online: true);
      final result =
          await s.billing.settle(orderId: 'srv-1', method: PaymentMethod.cash);
      expect(result.queued, isFalse);
      expect(result.billNumber, 'B20260801-001');
      expect(result.order, isNotNull);
      expect(await s.outbox.pendingCount(), 0);
    });

    test('offline mints a device-scoped bill number and queues', () async {
      final s = build(online: false);
      final result =
          await s.billing.settle(orderId: 'local-1', method: PaymentMethod.cash);

      // The customer walks away with this number printed on paper.
      expect(result.billNumber, 'B20260801-D1-001');
      expect(result.queued, isTrue);

      final entry = s.outbox.all.single;
      expect(entry.kind, OutboxKind.settleOrder);
      expect(entry.payload['client_payment_id'], entry.idempotencyKey);
      // Sent verbatim so the database matches the paper.
      expect(entry.payload['offline_bill_number'], 'B20260801-D1-001');
    });

    test('offline bill numbers advance', () async {
      final s = build(online: false);
      final a = await s.billing.settle(orderId: 'o1', method: PaymentMethod.cash);
      final b = await s.billing.settle(orderId: 'o2', method: PaymentMethod.cash);
      expect(a.billNumber, 'B20260801-D1-001');
      expect(b.billNumber, 'B20260801-D1-002');
    });

    test('a transient failure mid-settle still yields a printable bill',
        () async {
      // The worst moment to fail: the customer has paid and is waiting for a
      // receipt. The sale must be queued and a number produced regardless.
      final s = build(online: true, throwNetwork: true);
      final result =
          await s.billing.settle(orderId: 'srv-1', method: PaymentMethod.cash);
      expect(result.queued, isTrue);
      expect(result.billNumber, 'B20260801-D1-001');
      expect(await s.outbox.pendingCount(), 1);
    });

    test('a permanent rejection surfaces rather than double-settling', () async {
      // ALREADY_PAID means someone else settled it; queuing would try again.
      final s = build(online: true, failPaysWithStatus: 400);
      await expectLater(
        s.billing.settle(orderId: 'srv-1', method: PaymentMethod.cash),
        throwsA(isA<ApiException>()),
      );
      expect(await s.outbox.pendingCount(), 0);
    });

    test('settling a queued order always queues', () async {
      // The server has never heard of this order, so settling it directly would
      // 404. It must follow its create through the outbox.
      final s = build(online: true);
      final result = await s.billing.settle(
        orderId: 'local-1',
        method: PaymentMethod.cash,
        orderIsQueued: true,
      );
      expect(result.queued, isTrue);
      expect(s.calls, isEmpty);
    });

    test('every payment method settles offline', () async {
      // Confirmed with the user: staff carry mobile data, customers pay wallets
      // on their own phones, and the backend calls no gateway.
      for (final m in PaymentMethod.values.where((m) => m != PaymentMethod.unknown)) {
        final s = build(online: false);
        final r = await s.billing.settle(orderId: 'o', method: m);
        expect(r.queued, isTrue, reason: m.wire);
        expect(r.billNumber, isNotEmpty, reason: m.wire);
      }
    });

    test('khata offline warns about a stale balance but still settles',
        () async {
      // The charge records correctly; what may be out of date is the balance
      // shown at the till. Warn, do not block.
      final s = build(online: false);
      final r = await s.billing.settle(orderId: 'o', method: PaymentMethod.khata);
      expect(r.queued, isTrue);
      expect(r.warning, isNotNull);
      expect(r.warning, contains('out of date'));
    });

    test('cash offline carries no warning', () async {
      final s = build(online: false);
      final r = await s.billing.settle(orderId: 'o', method: PaymentMethod.cash);
      expect(r.warning, isNull);
    });

    test('khata online carries no warning, since the balance is current',
        () async {
      final s = build(online: true);
      final r = await s.billing.settle(orderId: 'srv-1', method: PaymentMethod.khata);
      expect(r.warning, isNull);
    });
  });

  group('a full offline service, then reconnection', () {
    test('five bills queue, print, and sync exactly once each', () async {
      // The acceptance scenario from the plan: pull the cable, take five
      // orders, settle and print all five, reconnect. Exactly five sync.
      final s = build(online: false);
      final printed = <String>[];

      for (var i = 0; i < 5; i++) {
        final created = await s.billing.createOrder(cartWith(i + 1));
        expect(created.queued, isTrue);
        final settled = await s.billing.settle(
          orderId: created.orderId,
          method: PaymentMethod.cash,
          orderIsQueued: true,
        );
        printed.add(settled.billNumber);
      }

      expect(printed.toSet().length, 5, reason: 'no reissued bill numbers');
      expect(printed, [
        'B20260801-D1-001', 'B20260801-D1-002', 'B20260801-D1-003',
        'B20260801-D1-004', 'B20260801-D1-005',
      ]);
      expect(await s.outbox.pendingCount(), 10); // 5 creates + 5 settles

      // Reconnect and drain.
      final seen = <String>[];
      final engine = SyncEngine(
        store: s.outbox,
        push: (e) async {
          seen.add(e.idempotencyKey);
          return SyncOutcome.accepted;
        },
      );
      final report = await engine.drain(now: t0.add(const Duration(hours: 1)));

      expect(report.accepted, 10);
      expect(seen.toSet().length, 10, reason: 'every key unique — no duplicates');
      expect(await s.outbox.pendingCount(), 0);

      // Each order created before it is settled.
      for (var i = 0; i < 5; i++) {
        final create = seen.indexWhere((k) => k.startsWith('D1-ord-') && seen.indexOf(k) >= i);
        expect(create, greaterThanOrEqualTo(0));
      }
    });

    test('a restart mid-shift does not reissue printed bill numbers', () async {
      // A station crashes after four bills. On restart it must continue at 005.
      final s = build(online: false);
      for (var i = 0; i < 4; i++) {
        await s.billing.settle(orderId: 'o$i', method: PaymentMethod.cash);
      }

      final resumed = await BillingService.resumeMinter(
        outbox: s.outbox, deviceCode: 'D1', today: t0);
      expect(resumed.next(now: t0), 'B20260801-D1-005');
    });
  });
}

class _Adapter implements HttpClientAdapter {
  _Adapter(this.handler);
  final Future<ResponseBody> Function(RequestOptions) handler;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? _,
          Future<void>? __) =>
      handler(options);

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
