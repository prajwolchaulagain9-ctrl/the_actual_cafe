import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// The offline engine is the highest-risk code in the project: its failure mode
/// is a customer charged twice, or a settled bill the server never hears about.
/// These tests exist to make those outcomes impossible rather than unlikely.
void main() {
  final t0 = DateTime.utc(2026, 8, 1, 10);

  OutboxEntry entry(
    String id, {
    OutboxKind kind = OutboxKind.createOrder,
    String? key,
    int attempts = 0,
    DateTime? created,
    DateTime? lastAttempt,
    OutboxState state = OutboxState.pending,
  }) =>
      OutboxEntry(
        id: id,
        kind: kind,
        idempotencyKey: key ?? 'D1-ord-$id',
        payload: const {'x': 1},
        createdAt: created ?? t0,
        attempts: attempts,
        lastAttemptAt: lastAttempt,
        state: state,
      );

  group('OutboxFactory always attaches an idempotency key', () {
    const f = OutboxFactory(deviceCode: 'D1');

    test('createOrder embeds client_order_id in the payload', () {
      // Without this the server cannot recognise a retry, and a flaky
      // connection creates duplicate orders.
      final e = f.createOrder(
        localId: 'local-1',
        body: {'order_type': 'takeaway'},
        createdAt: t0,
      );
      expect(e.idempotencyKey, 'D1-ord-local-1');
      expect(e.payload['client_order_id'], 'D1-ord-local-1');
      expect(e.payload['order_type'], 'takeaway');
    });

    test('settleOrder embeds client_payment_id', () {
      // This is what stops a replayed settlement double-charging khata or
      // double-awarding loyalty points.
      final e = f.settleOrder(
        localId: 'local-2',
        orderId: 'ord-9',
        method: PaymentMethod.khata,
        createdAt: t0,
        billNumber: 'B20260801-D1-004',
        customerPhone: '9800000000',
      );
      expect(e.idempotencyKey, 'D1-pay-local-2');
      expect(e.payload['client_payment_id'], 'D1-pay-local-2');
      expect(e.payload['payment_method'], 'khata');
      expect(e.payload['offline_bill_number'], 'B20260801-D1-004');
      expect(e.payload['customer_phone'], '9800000000');
    });

    test('two devices produce different keys for the same local id', () {
      // Local ids restart from scratch per device; without the device prefix,
      // two stations would generate colliding keys and one bill would be lost.
      const other = OutboxFactory(deviceCode: 'D2');
      final a = f.createOrder(localId: 'x', body: const {}, createdAt: t0);
      final b = other.createOrder(localId: 'x', body: const {}, createdAt: t0);
      expect(a.idempotencyKey, isNot(b.idempotencyKey));
    });

    test('order and payment keys never collide for one local id', () {
      final a = f.createOrder(localId: 'same', body: const {}, createdAt: t0);
      final b = f.settleOrder(
          localId: 'same', orderId: 'o', method: PaymentMethod.cash, createdAt: t0);
      expect(a.idempotencyKey, isNot(b.idempotencyKey));
    });

    test('an offline bill number is carried so paper matches the database', () {
      final e = f.settleOrder(
        localId: 'l', orderId: 'o', method: PaymentMethod.cash,
        createdAt: t0, billNumber: 'B20260801-D1-007',
      );
      expect(e.billNumber, 'B20260801-D1-007');
    });
  });

  group('OutboxEntry persistence', () {
    test('round-trips through JSON', () {
      // The queue must survive a crash mid-service.
      final original = const OutboxFactory(deviceCode: 'D1').settleOrder(
        localId: 'l1', orderId: 'o1', method: PaymentMethod.esewa,
        createdAt: t0, billNumber: 'B1',
      );
      final back = OutboxEntry.fromJson(original.toJson());
      expect(back.id, original.id);
      expect(back.kind, OutboxKind.settleOrder);
      expect(back.idempotencyKey, original.idempotencyKey);
      expect(back.payload['payment_method'], 'esewa');
      expect(back.billNumber, 'B1');
      expect(back.createdAt, original.createdAt);
    });

    test('survives a payload stored as a decoded map', () {
      final json = entry('e1').toJson()..['payload'] = {'a': 2};
      expect(OutboxEntry.fromJson(json).payload['a'], 2);
    });
  });

  group('backoff', () {
    final engine = SyncEngine(store: InMemoryOutboxStore(), push: (_) async => SyncOutcome.accepted);

    test('first attempt is immediate', () {
      expect(engine.backoffFor(0), Duration.zero);
    });

    test('doubles each failure', () {
      expect(engine.backoffFor(1), const Duration(seconds: 2));
      expect(engine.backoffFor(2), const Duration(seconds: 4));
      expect(engine.backoffFor(3), const Duration(seconds: 8));
    });

    test('is capped so a returning connection is noticed promptly', () {
      // Without a cap an ever-doubling delay means a cafe whose wifi returns
      // after an hour waits hours more for its bills to sync.
      expect(engine.backoffFor(20), const Duration(minutes: 5));
      expect(engine.backoffFor(100), const Duration(minutes: 5));
    });

    test('an entry is not retried before its backoff elapses', () {
      final e = entry('a', attempts: 2, lastAttempt: t0);
      expect(engine.isDue(e, t0.add(const Duration(seconds: 1))), isFalse);
      expect(engine.isDue(e, t0.add(const Duration(seconds: 5))), isTrue);
    });

    test('a never-attempted entry is always due', () {
      expect(engine.isDue(entry('a'), t0), isTrue);
    });
  });

  group('drain', () {
    test('sends pending entries oldest first', () async {
      // A settlement cannot precede the order it settles.
      final store = InMemoryOutboxStore();
      await store.add(entry('third', created: t0.add(const Duration(minutes: 2))));
      await store.add(entry('first', created: t0));
      await store.add(entry('second', created: t0.add(const Duration(minutes: 1))));

      final sent = <String>[];
      final engine = SyncEngine(
        store: store,
        push: (e) async {
          sent.add(e.id);
          return SyncOutcome.accepted;
        },
      );

      final report = await engine.drain(now: t0.add(const Duration(hours: 1)));
      expect(sent, ['first', 'second', 'third']);
      expect(report.accepted, 3);
      expect(await store.pendingCount(), 0);
    });

    test('removes an entry only after the server accepts it', () async {
      final store = InMemoryOutboxStore();
      await store.add(entry('a'));
      final engine = SyncEngine(store: store, push: (_) async => SyncOutcome.accepted);
      await engine.drain(now: t0);
      expect(store.all, isEmpty);
    });

    test('keeps an entry when the push fails', () async {
      // Losing this entry loses a settled bill.
      final store = InMemoryOutboxStore();
      await store.add(entry('a'));
      final engine = SyncEngine(store: store, push: (_) async => SyncOutcome.retry);

      final report = await engine.drain(now: t0);
      expect(report.accepted, 0);
      expect(report.failed, 1);
      expect(store.all.single.id, 'a');
      expect(store.all.single.attempts, 1);
      expect(store.all.single.isPending, isTrue);
    });

    test('a thrown exception is treated as retryable, not fatal', () async {
      final store = InMemoryOutboxStore();
      await store.add(entry('a'));
      final engine = SyncEngine(
        store: store,
        push: (_) async => throw Exception('socket died'),
      );
      final report = await engine.drain(now: t0);
      expect(report.failed, 1);
      expect(store.all.single.isPending, isTrue);
    });

    test('stops at the first failure so dependants do not overtake it',
        () async {
      // If the create fails and the settle went anyway, the server would be
      // asked to settle an order it has never seen.
      final store = InMemoryOutboxStore();
      await store.add(entry('create', created: t0));
      await store.add(entry('settle',
          kind: OutboxKind.settleOrder, created: t0.add(const Duration(seconds: 1))));

      final sent = <String>[];
      final engine = SyncEngine(
        store: store,
        push: (e) async {
          sent.add(e.id);
          return SyncOutcome.retry;
        },
      );

      await engine.drain(now: t0.add(const Duration(hours: 1)));
      expect(sent, ['create'], reason: 'must not attempt the dependant');
      expect(await store.pendingCount(), 2);
    });

    test('stops when the head entry is still backing off', () async {
      final store = InMemoryOutboxStore();
      await store.add(entry('blocked', attempts: 3, lastAttempt: t0, created: t0));
      await store.add(entry('behind', created: t0.add(const Duration(seconds: 1))));

      final sent = <String>[];
      final engine = SyncEngine(
        store: store,
        push: (e) async {
          sent.add(e.id);
          return SyncOutcome.accepted;
        },
      );

      await engine.drain(now: t0.add(const Duration(seconds: 1)));
      expect(sent, isEmpty);
    });

    test('parks an entry the server permanently rejects', () async {
      // A deleted menu item will never succeed; retrying forever would block
      // every bill behind it for the rest of the shift.
      final store = InMemoryOutboxStore();
      await store.add(entry('bad'));
      final engine = SyncEngine(store: store, push: (_) async => SyncOutcome.park);

      final report = await engine.drain(now: t0);
      expect(report.parked, 1);
      expect(report.needsAttention, isTrue);
      expect(store.all.single.isParked, isTrue);
      // Parked, never deleted: it represents money taken from a customer.
      expect(store.all.length, 1);
    });

    test('parks after maxAttempts rather than retrying forever', () async {
      final store = InMemoryOutboxStore();
      await store.add(entry('poison', attempts: 2));
      final engine = SyncEngine(
        store: store,
        push: (_) async => SyncOutcome.retry,
        maxAttempts: 3,
      );

      final report = await engine.drain(now: t0.add(const Duration(hours: 1)));
      expect(report.parked, 1);
      expect(store.all.single.isParked, isTrue);
      expect(store.all.single.lastError, contains('Gave up'));
    });

    test('parks an entry with no idempotency key instead of sending it',
        () async {
      // Sending it could double-charge on retry. Refuse.
      final store = InMemoryOutboxStore();
      await store.add(entry('nokey', key: ''));
      var pushed = false;
      final engine = SyncEngine(
        store: store,
        push: (_) async {
          pushed = true;
          return SyncOutcome.accepted;
        },
      );

      final report = await engine.drain(now: t0);
      expect(pushed, isFalse);
      expect(report.parked, 1);
      expect(store.all.single.lastError, contains('idempotency'));
    });

    test('a parked entry is skipped on later drains', () async {
      final store = InMemoryOutboxStore();
      await store.add(entry('parked', state: OutboxState.parked));
      var pushed = 0;
      final engine = SyncEngine(
        store: store,
        push: (_) async {
          pushed++;
          return SyncOutcome.accepted;
        },
      );
      await engine.drain(now: t0);
      expect(pushed, 0);
      expect((await store.parked()).length, 1);
    });

    test('concurrent drains do not double-send', () async {
      // Connectivity events can fire while a drain is already running; sending
      // twice would rely entirely on server-side idempotency to save us.
      final store = InMemoryOutboxStore();
      await store.add(entry('a'));

      var pushes = 0;
      final engine = SyncEngine(
        store: store,
        push: (_) async {
          pushes++;
          await Future<void>.delayed(const Duration(milliseconds: 40));
          return SyncOutcome.accepted;
        },
      );

      final results = await Future.wait([
        engine.drain(now: t0),
        engine.drain(now: t0),
      ]);

      expect(pushes, 1);
      expect(results.where((r) => r.skipped).length, 1);
    });

    test('a full offline shift drains completely once back online', () async {
      // The acceptance scenario: 12 bills taken with no connection, then the
      // wifi returns. Every bill must sync exactly once.
      final store = InMemoryOutboxStore();
      const factory = OutboxFactory(deviceCode: 'D1');
      final minter = OfflineBillNumberMinter(deviceCode: 'D1', today: t0);

      for (var i = 0; i < 12; i++) {
        final created = t0.add(Duration(minutes: i));
        await store.add(factory.createOrder(
            localId: 'o$i', body: {'order_type': 'dine_in'}, createdAt: created));
        await store.add(factory.settleOrder(
          localId: 'p$i',
          orderId: 'o$i',
          method: PaymentMethod.cash,
          createdAt: created.add(const Duration(seconds: 30)),
          billNumber: minter.next(now: created),
        ));
      }
      expect(await store.pendingCount(), 24);

      final seenKeys = <String>[];
      final engine = SyncEngine(
        store: store,
        push: (e) async {
          seenKeys.add(e.idempotencyKey);
          return SyncOutcome.accepted;
        },
      );

      final report = await engine.drain(now: t0.add(const Duration(hours: 2)));

      expect(report.accepted, 24);
      expect(await store.pendingCount(), 0);
      expect(seenKeys.toSet().length, 24, reason: 'every key must be unique');

      // Each order must be created before it is settled.
      for (var i = 0; i < 12; i++) {
        expect(seenKeys.indexOf('D1-ord-o$i'),
            lessThan(seenKeys.indexOf('D1-pay-p$i')));
      }
    });

    test('an interrupted drain resumes without resending accepted entries',
        () async {
      // The connection drops halfway through syncing. On the next attempt only
      // the unsent bills go — resending would rely on the server to dedupe.
      final store = InMemoryOutboxStore();
      const factory = OutboxFactory(deviceCode: 'D1');
      for (var i = 0; i < 5; i++) {
        await store.add(factory.createOrder(
            localId: 'o$i', body: const {}, createdAt: t0.add(Duration(minutes: i))));
      }

      var calls = 0;
      final firstPass = <String>[];
      final engine1 = SyncEngine(
        store: store,
        push: (e) async {
          calls++;
          if (calls > 3) return SyncOutcome.retry;
          firstPass.add(e.id);
          return SyncOutcome.accepted;
        },
      );
      await engine1.drain(now: t0.add(const Duration(hours: 1)));
      expect(firstPass, ['o0', 'o1', 'o2']);
      expect(await store.pendingCount(), 2);

      final secondPass = <String>[];
      final engine2 = SyncEngine(
        store: store,
        push: (e) async {
          secondPass.add(e.id);
          return SyncOutcome.accepted;
        },
      );
      await engine2.drain(now: t0.add(const Duration(hours: 2)));

      expect(secondPass, ['o3', 'o4'], reason: 'accepted entries must not resend');
      expect(await store.pendingCount(), 0);
    });

    test('progress is reported so the UI can show a queue draining', () async {
      final store = InMemoryOutboxStore();
      for (var i = 0; i < 3; i++) {
        await store.add(entry('e$i', created: t0.add(Duration(seconds: i))));
      }
      final engine = SyncEngine(store: store, push: (_) async => SyncOutcome.accepted);
      final seen = <int>[];
      final sub = engine.progress.listen((p) => seen.add(p.completed));

      await engine.drain(now: t0.add(const Duration(hours: 1)));
      await Future<void>.delayed(Duration.zero);
      await sub.cancel();
      await engine.dispose();

      expect(seen, containsAllInOrder([0, 1, 2, 3]));
    });
  });

  group('store', () {
    test('recovers the last bill number so a restart does not reissue one',
        () async {
      final store = InMemoryOutboxStore();
      const f = OutboxFactory(deviceCode: 'D1');
      await store.add(f.settleOrder(
          localId: 'a', orderId: 'o', method: PaymentMethod.cash,
          createdAt: t0, billNumber: 'B20260801-D1-001'));
      await store.add(f.settleOrder(
          localId: 'b', orderId: 'o2', method: PaymentMethod.cash,
          createdAt: t0, billNumber: 'B20260801-D1-002'));

      final last = await store.lastBillNumber();
      expect(last, 'B20260801-D1-002');

      // Which the minter then resumes from, rather than reprinting 001.
      final minter = OfflineBillNumberMinter.resume(
          deviceCode: 'D1', lastBillNumber: last, today: t0);
      expect(minter.next(now: t0), 'B20260801-D1-003');
    });

    test('pendingCount drives the offline banner', () async {
      final store = InMemoryOutboxStore();
      expect(await store.pendingCount(), 0);
      await store.add(entry('a'));
      await store.add(entry('b'));
      expect(await store.pendingCount(), 2);
      await store.remove('a');
      expect(await store.pendingCount(), 1);
    });
  });
}
