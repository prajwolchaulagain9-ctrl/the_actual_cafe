import 'dart:convert';

import 'package:drift/drift.dart';
import 'package:swadlink_core/swadlink_core.dart' as core;
import 'package:swadlink_db/src/database.dart';

/// Durable [core.OutboxStore] backed by a Drift SQLite database.
///
/// Key invariant: [add] updates the bill-number high-water mark in `app_meta`
/// inside the same transaction, and [remove] never touches `app_meta`.
/// This means `lastBillNumber()` always returns the highest bill number ever
/// minted on this device, regardless of how many entries have been drained.
class DriftOutboxStore implements core.OutboxStore {
  DriftOutboxStore(this._db);

  final SwadlinkDatabase _db;

  core.OutboxEntry _mapRow(OutboxRow row) {
    return core.OutboxEntry(
      id: row.id,
      kind: core.OutboxKind.fromWire(row.kind),
      idempotencyKey: row.idempotencyKey,
      payload: jsonDecode(row.payload) as Map<String, dynamic>,
      createdAt: DateTime.fromMillisecondsSinceEpoch(row.createdAt, isUtc: true),
      state: core.OutboxState.values.firstWhere(
        (s) => s.name == row.state,
        orElse: () => core.OutboxState.pending,
      ),
      attempts: row.attempts,
      lastAttemptAt: row.lastAttemptAt != null
          ? DateTime.fromMillisecondsSinceEpoch(row.lastAttemptAt!, isUtc: true)
          : null,
      lastError: row.lastError,
      orderId: row.orderId,
      billNumber: row.billNumber,
      serverOrderId: row.serverOrderId,
    );
  }

  Insertable<OutboxRow> _entryToInsertable(core.OutboxEntry entry) {
    return OutboxRowsCompanion.insert(
      id: entry.id,
      kind: entry.kind.wire,
      idempotencyKey: entry.idempotencyKey,
      payload: jsonEncode(entry.payload),
      createdAt: entry.createdAt.millisecondsSinceEpoch,
      state: entry.state.name,
      attempts: Value(entry.attempts),
      lastAttemptAt: Value(entry.lastAttemptAt?.millisecondsSinceEpoch),
      lastError: Value(entry.lastError),
      orderId: Value(entry.orderId),
      billNumber: Value(entry.billNumber),
      serverOrderId: Value(entry.serverOrderId),
    );
  }

  @override
  Future<void> add(core.OutboxEntry entry) async {
    await _db.transaction(() async {
      await _db.into(_db.outboxRows).insert(
            _entryToInsertable(entry),
            mode: InsertMode.insertOrIgnore,
          );

      if (entry.billNumber != null) {
        final currentMarkRow = await (_db.select(_db.appMeta)
              ..where((t) => t.key.equals('last_bill_number')))
            .getSingleOrNull();

        final currentMark = currentMarkRow?.value;

        if (currentMark == null || entry.billNumber!.compareTo(currentMark) > 0) {
          await _db.into(_db.appMeta).insert(
                AppMetaCompanion.insert(key: 'last_bill_number', value: entry.billNumber!),
                mode: InsertMode.insertOrReplace,
              );
        }
      }
    });
  }

  @override
  Future<List<core.OutboxEntry>> pending() async {
    final query = _db.select(_db.outboxRows)
      ..where((t) => t.state.equals(core.OutboxState.pending.name))
      ..orderBy([
        (t) => OrderingTerm(expression: t.createdAt, mode: OrderingMode.asc),
        (t) => OrderingTerm(expression: t.seq, mode: OrderingMode.asc),
      ]);
    final rows = await query.get();
    return rows.map(_mapRow).toList();
  }

  @override
  Future<List<core.OutboxEntry>> parked() async {
    final query = _db.select(_db.outboxRows)
      ..where((t) => t.state.equals(core.OutboxState.parked.name));
    final rows = await query.get();
    return rows.map(_mapRow).toList();
  }

  @override
  Future<void> update(core.OutboxEntry entry) async {
    await (_db.update(_db.outboxRows)..where((t) => t.id.equals(entry.id)))
        .write(_entryToInsertable(entry));
  }

  @override
  Future<void> remove(String id) async {
    await (_db.delete(_db.outboxRows)..where((t) => t.id.equals(id))).go();
  }

  @override
  Future<int> pendingCount() async {
    final countExp = _db.outboxRows.id.count();
    final query = _db.selectOnly(_db.outboxRows)
      ..addColumns([countExp])
      ..where(_db.outboxRows.state.equals(core.OutboxState.pending.name));
    final result = await query.getSingle();
    return result.read(countExp) ?? 0;
  }

  @override
  Future<String?> lastBillNumber() async {
    final row = await (_db.select(_db.appMeta)
          ..where((t) => t.key.equals('last_bill_number')))
        .getSingleOrNull();
    return row?.value;
  }
}
