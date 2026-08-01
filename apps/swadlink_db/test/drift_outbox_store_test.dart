import 'dart:io';

import 'package:drift/drift.dart' show driftRuntimeOptions;
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_db/swadlink_db.dart';
import 'package:test/test.dart';

import 'outbox_store_contract.dart';

void main() {
  // Each test creates its own independent executor; suppress the spurious
  // "multiple databases" debug warning that fires when two SwadlinkDatabase
  // instances exist simultaneously in the same process.
  setUpAll(() => driftRuntimeOptions.dontWarnAboutMultipleDatabases = true);
  // ── 1. Shared contract against InMemoryOutboxStore ───────────────────────
  runOutboxStoreContract('InMemoryOutboxStore (contract)', () => InMemoryOutboxStore());

  // ── 2. Shared contract against DriftOutboxStore (in-memory) ─────────────
  group('DriftOutboxStore (contract)', () {
    late SwadlinkDatabase db;

    setUp(() {
      db = SwadlinkDatabase(openMemoryConnection());
    });

    tearDown(() async => db.close());

    runOutboxStoreContract('DriftOutboxStore', () {
      db = SwadlinkDatabase(openMemoryConnection());
      return DriftOutboxStore(db);
    });
  });

  // ── 3. Drift-only: durability across process death ───────────────────────
  group('DriftOutboxStore durability', () {
    late Directory tempDir;
    late File dbFile;

    setUp(() async {
      tempDir = await Directory.systemTemp.createTemp('swadlink_db_test_');
      dbFile = File('${tempDir.path}/test.db');
    });

    tearDown(() async {
      await tempDir.delete(recursive: true);
    });

    test('pending entries survive close + reopen', () async {
      final entry = OutboxEntry(
        id: 'durable-1',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'idem-1',
        payload: {'table': 5, 'items': []},
        createdAt: DateTime(2026, 8, 1),
      );

      final db1 = SwadlinkDatabase(openFileConnection(dbFile));
      final store1 = DriftOutboxStore(db1);
      await store1.add(entry);
      await db1.close();

      final db2 = SwadlinkDatabase(openFileConnection(dbFile));
      final store2 = DriftOutboxStore(db2);
      final pending = await store2.pending();
      await db2.close();

      expect(pending, hasLength(1));
      expect(pending.first.id, 'durable-1');
      expect(pending.first.payload, {'table': 5, 'items': []});
    });

    test('bill-number high-water survives full drain + reopen (the defect)', () async {
      final entries = [
        for (int i = 1; i <= 5; i++)
          OutboxEntry(
            id: 'order-$i',
            kind: OutboxKind.createOrder,
            idempotencyKey: 'idem-$i',
            payload: {},
            createdAt: DateTime(2026, 8, 1, 0, i),
            billNumber: 'B202608${i.toString().padLeft(2, '0')}',
          ),
      ];

      final db1 = SwadlinkDatabase(openFileConnection(dbFile));
      final store1 = DriftOutboxStore(db1);

      for (final e in entries) {
        await store1.add(e);
      }

      expect(await store1.lastBillNumber(), 'B20260805');

      // Simulate SyncEngine.drain() removing every entry.
      for (final e in entries) {
        await store1.remove(e.id);
      }

      expect(
        await store1.lastBillNumber(),
        'B20260805',
        reason: 'remove() must not regress the high-water mark',
      );
      await db1.close();

      // Simulate an app restart.
      final db2 = SwadlinkDatabase(openFileConnection(dbFile));
      final store2 = DriftOutboxStore(db2);
      final afterReopen = await store2.lastBillNumber();
      await db2.close();

      expect(
        afterReopen,
        'B20260805',
        reason: 'high-water mark must survive process death after full drain',
      );
    });

    test('remove() never regresses the high-water mark', () async {
      final db = SwadlinkDatabase(openFileConnection(dbFile));
      final store = DriftOutboxStore(db);

      await store.add(OutboxEntry(
        id: 'a',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'ia',
        payload: {},
        createdAt: DateTime(2026, 8, 1),
        billNumber: 'B005',
      ));
      await store.remove('a');
      expect(await store.lastBillNumber(), 'B005');
      await db.close();
    });

    test('insert-or-ignore on duplicate id', () async {
      final db = SwadlinkDatabase(openFileConnection(dbFile));
      final store = DriftOutboxStore(db);

      final entry = OutboxEntry(
        id: 'dup-1',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'idem-dup',
        payload: {'original': true},
        createdAt: DateTime(2026, 8, 1),
      );

      await store.add(entry);
      // Second add with same id must not throw and must not create a duplicate.
      await store.add(entry.copyWith(state: OutboxState.parked));

      final all = await store.pending();
      expect(all, hasLength(1));
      expect(
        all.first.state,
        OutboxState.pending,
        reason: 'original state must be preserved on duplicate add',
      );
      await db.close();
    });

    test('FIFO is stable when createdAt ties (resolved by seq)', () async {
      final db = SwadlinkDatabase(openFileConnection(dbFile));
      final store = DriftOutboxStore(db);

      final same = DateTime(2026, 8, 1, 12, 0, 0);
      final ids = ['z', 'a', 'm'];
      for (final id in ids) {
        await store.add(OutboxEntry(
          id: id,
          kind: OutboxKind.createOrder,
          idempotencyKey: 'idem-$id',
          payload: {},
          createdAt: same,
        ));
      }

      final pending = await store.pending();
      expect(
        pending.map((e) => e.id).toList(),
        ['z', 'a', 'm'],
        reason: 'Insertion order must be preserved when createdAt ties',
      );
      await db.close();
    });

    test('payload round-trips unicode, nested maps, empty map', () async {
      final db = SwadlinkDatabase(openFileConnection(dbFile));
      final store = DriftOutboxStore(db);

      final payload = <String, dynamic>{
        'unicode': 'नेपाली 日本語 한국어 🍕',
        'nested': {'deep': true, 'list': [1, 2, 3]},
        'empty': <String, dynamic>{},
      };

      await store.add(OutboxEntry(
        id: 'payload-test',
        kind: OutboxKind.createOrder,
        idempotencyKey: 'idem-payload',
        payload: payload,
        createdAt: DateTime(2026, 8, 1),
      ));

      final fetched = (await store.pending()).first;
      expect(fetched.payload, payload);
      await db.close();
    });
  });
}
