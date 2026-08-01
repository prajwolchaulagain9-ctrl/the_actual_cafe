import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

void runOutboxStoreContract(
    String description, OutboxStore Function() createStore) {
  group(description, () {
    late OutboxStore store;

    setUp(() {
      store = createStore();
    });

    test('adds and retrieves pending entries in order', () async {
      final entry1 = OutboxEntry(
        id: '1',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'key1',
        payload: {'foo': 'bar'},
        createdAt: DateTime(2026, 1, 1),
      );
      final entry2 = OutboxEntry(
        id: '2',
        kind: OutboxKind.settleOrder,
        idempotencyKey: 'key2',
        payload: {'baz': 'qux'},
        createdAt: DateTime(2026, 1, 2),
      );

      await store.add(entry2);
      await store.add(entry1);

      final pending = await store.pending();
      expect(pending, hasLength(2));
      // Should be sorted by createdAt
      expect(pending[0].id, '1');
      expect(pending[1].id, '2');
      
      expect(await store.pendingCount(), 2);
    });

    test('updates state from pending to parked', () async {
      final entry = OutboxEntry(
        id: '1',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'key1',
        payload: {},
        createdAt: DateTime(2026, 1, 1),
      );

      await store.add(entry);
      expect((await store.pending()).length, 1);
      expect((await store.parked()).length, 0);

      await store.update(entry.copyWith(state: OutboxState.parked));

      expect((await store.pending()).length, 0);
      expect((await store.parked()).length, 1);
    });

    test('removes entry', () async {
      final entry = OutboxEntry(
        id: '1',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'key1',
        payload: {},
        createdAt: DateTime(2026, 1, 1),
      );

      await store.add(entry);
      await store.remove('1');
      expect(await store.pendingCount(), 0);
    });

    test('advances lastBillNumber', () async {
      expect(await store.lastBillNumber(), isNull);

      final entry1 = OutboxEntry(
        id: '1',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'key1',
        payload: {},
        createdAt: DateTime(2026, 1, 1),
        billNumber: 'B001',
      );
      await store.add(entry1);
      expect(await store.lastBillNumber(), 'B001');

      final entry2 = OutboxEntry(
        id: '2',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'key2',
        payload: {},
        createdAt: DateTime(2026, 1, 2),
        billNumber: 'B005',
      );
      await store.add(entry2);
      expect(await store.lastBillNumber(), 'B005');
      
      // A smaller bill number should not regress the high water mark
      final entry3 = OutboxEntry(
        id: '3',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'key3',
        payload: {},
        createdAt: DateTime(2026, 1, 3),
        billNumber: 'B002',
      );
      await store.add(entry3);
      expect(await store.lastBillNumber(), 'B005');
    });
  });
}
