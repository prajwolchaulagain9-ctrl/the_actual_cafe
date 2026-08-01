import 'dart:async';
import 'dart:convert';

import '../models/enums.dart';

/// What a queued mutation does when it reaches the server.
enum OutboxKind {
  createOrder('create_order'),
  settleOrder('settle_order'),
  updateOrderStatus('update_order_status'),
  updateItemStatus('update_item_status');

  const OutboxKind(this.wire);
  final String wire;

  static OutboxKind fromWire(String raw) => OutboxKind.values.firstWhere(
        (v) => v.wire == raw,
        orElse: () => OutboxKind.createOrder,
      );
}

/// Where a queued mutation currently stands.
enum OutboxState {
  /// Waiting to be sent.
  pending,

  /// Sent and accepted. Kept briefly for the UI, then purged.
  done,

  /// The server rejected it in a way retrying cannot fix (validation, a deleted
  /// menu item). Needs a human, and must never be silently dropped — it
  /// represents money that was taken from a customer.
  parked,
}

/// A mutation queued while offline.
///
/// The outbox is append-only: an entry moves between states but is never
/// rewritten in place, and is only removed after the server has confirmed it.
/// Anything looser risks losing a settled bill.
class OutboxEntry {
  const OutboxEntry({
    required this.id,
    required this.kind,
    required this.idempotencyKey,
    required this.payload,
    required this.createdAt,
    this.state = OutboxState.pending,
    this.attempts = 0,
    this.lastAttemptAt,
    this.lastError,
    this.orderId,
    this.billNumber,
    this.serverOrderId,
  });

  final String id;
  final OutboxKind kind;

  /// `client_order_id` or `client_payment_id` (Phase 0.2). This is what makes a
  /// retry safe: the server returns the original result rather than applying the
  /// mutation twice. An entry without one must never be sent.
  final String idempotencyKey;

  final Map<String, dynamic> payload;
  final DateTime createdAt;
  final OutboxState state;
  final int attempts;
  final DateTime? lastAttemptAt;
  final String? lastError;

  /// Local order id, so the UI can tie a queued entry back to a bill.
  final String? orderId;

  /// Bill number already printed on the customer's receipt, if any. The server
  /// accepts it verbatim on sync so paper and database agree.
  final String? billNumber;

  /// Server-assigned id, once known.
  final String? serverOrderId;

  bool get isPending => state == OutboxState.pending;
  bool get isParked => state == OutboxState.parked;

  OutboxEntry copyWith({
    OutboxState? state,
    int? attempts,
    DateTime? lastAttemptAt,
    String? lastError,
    String? serverOrderId,
  }) =>
      OutboxEntry(
        id: id,
        kind: kind,
        idempotencyKey: idempotencyKey,
        payload: payload,
        createdAt: createdAt,
        state: state ?? this.state,
        attempts: attempts ?? this.attempts,
        lastAttemptAt: lastAttemptAt ?? this.lastAttemptAt,
        lastError: lastError ?? this.lastError,
        orderId: orderId,
        billNumber: billNumber,
        serverOrderId: serverOrderId ?? this.serverOrderId,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'kind': kind.wire,
        'idempotency_key': idempotencyKey,
        'payload': jsonEncode(payload),
        'created_at': createdAt.toIso8601String(),
        'state': state.name,
        'attempts': attempts,
        'last_attempt_at': lastAttemptAt?.toIso8601String(),
        'last_error': lastError,
        'order_id': orderId,
        'bill_number': billNumber,
        'server_order_id': serverOrderId,
      };

  factory OutboxEntry.fromJson(Map<String, dynamic> json) {
    final rawPayload = json['payload'];
    return OutboxEntry(
      id: json['id'] as String,
      kind: OutboxKind.fromWire(json['kind'] as String? ?? ''),
      idempotencyKey: json['idempotency_key'] as String? ?? '',
      payload: rawPayload is String
          ? (jsonDecode(rawPayload) as Map<String, dynamic>)
          : Map<String, dynamic>.from(rawPayload as Map),
      createdAt: DateTime.parse(json['created_at'] as String),
      state: OutboxState.values.firstWhere(
        (s) => s.name == json['state'],
        orElse: () => OutboxState.pending,
      ),
      attempts: json['attempts'] as int? ?? 0,
      lastAttemptAt: json['last_attempt_at'] == null
          ? null
          : DateTime.tryParse(json['last_attempt_at'] as String),
      lastError: json['last_error'] as String?,
      orderId: json['order_id'] as String?,
      billNumber: json['bill_number'] as String?,
      serverOrderId: json['server_order_id'] as String?,
    );
  }
}

/// Durable storage for the outbox.
///
/// Abstract so the queue logic can be tested without SQLite. The desktop and
/// mobile apps back this with Drift; [InMemoryOutboxStore] serves tests.
///
/// Implementations MUST survive process death — the whole point is that a
/// station can crash mid-service and not lose a settled bill.
abstract class OutboxStore {
  Future<void> add(OutboxEntry entry);

  /// Pending entries in insertion order. Order matters: an order must be
  /// created before it can be settled.
  Future<List<OutboxEntry>> pending();

  Future<List<OutboxEntry>> parked();

  Future<void> update(OutboxEntry entry);

  /// Removes an entry. Called ONLY after the server has confirmed it.
  Future<void> remove(String id);

  Future<int> pendingCount();

  /// The last bill number this device minted, so the sequence resumes after a
  /// restart instead of reissuing printed numbers.
  Future<String?> lastBillNumber();
}

/// Non-durable [OutboxStore] for tests.
class InMemoryOutboxStore implements OutboxStore {
  final List<OutboxEntry> _entries = [];
  String? _lastBillNumber;

  List<OutboxEntry> get all => List.unmodifiable(_entries);

  @override
  Future<void> add(OutboxEntry entry) async {
    _entries.add(entry);
    if (entry.billNumber != null) {
      if (_lastBillNumber == null || entry.billNumber!.compareTo(_lastBillNumber!) > 0) {
        _lastBillNumber = entry.billNumber;
      }
    }
  }

  @override
  Future<List<OutboxEntry>> pending() async =>
      _entries.where((e) => e.isPending).toList()
        ..sort((a, b) => a.createdAt.compareTo(b.createdAt));

  @override
  Future<List<OutboxEntry>> parked() async =>
      _entries.where((e) => e.isParked).toList();

  @override
  Future<void> update(OutboxEntry entry) async {
    final i = _entries.indexWhere((e) => e.id == entry.id);
    if (i >= 0) _entries[i] = entry;
  }

  @override
  Future<void> remove(String id) async =>
      _entries.removeWhere((e) => e.id == id);

  @override
  Future<int> pendingCount() async => _entries.where((e) => e.isPending).length;

  @override
  Future<String?> lastBillNumber() async => _lastBillNumber;
}

/// The outcome of pushing one entry.
enum SyncOutcome {
  /// Accepted (or idempotently replayed). Safe to remove.
  accepted,

  /// Transport or server failure. Keep and retry.
  retry,

  /// Permanently rejected. Park for a human.
  park,
}

/// Sends one queued mutation to the server.
///
/// Kept as a callback so the engine has no dependency on the service layer,
/// which makes the retry and ordering logic testable with a fake.
typedef OutboxPusher = Future<SyncOutcome> Function(OutboxEntry entry);

/// Drains the outbox when connectivity allows.
///
/// Rules that must not be relaxed:
///  * FIFO — a settlement cannot precede the order it settles.
///  * An entry is removed only after [SyncOutcome.accepted].
///  * A failed entry blocks the ones behind it, because they may depend on it.
///  * Every entry carries an idempotency key, so a retry is always safe.
class SyncEngine {
  SyncEngine({
    required this.store,
    required this.push,
    this.maxAttempts = 8,
    this.baseBackoff = const Duration(seconds: 2),
    this.maxBackoff = const Duration(minutes: 5),
  });

  final OutboxStore store;
  final OutboxPusher push;

  /// After this many failures an entry is parked rather than retried forever.
  /// A poison entry that never succeeds would otherwise block the queue behind
  /// it for the rest of the shift.
  final int maxAttempts;

  final Duration baseBackoff;
  final Duration maxBackoff;

  final _progress = StreamController<SyncProgress>.broadcast();
  Stream<SyncProgress> get progress => _progress.stream;

  bool _draining = false;
  bool get isDraining => _draining;

  /// Exponential backoff for an entry that has failed [attempts] times.
  Duration backoffFor(int attempts) {
    if (attempts <= 0) return Duration.zero;
    final ms = baseBackoff.inMilliseconds * (1 << (attempts - 1).clamp(0, 20));
    return ms >= maxBackoff.inMilliseconds
        ? maxBackoff
        : Duration(milliseconds: ms);
  }

  /// Whether an entry is due for another attempt.
  bool isDue(OutboxEntry entry, DateTime now) {
    if (entry.attempts == 0 || entry.lastAttemptAt == null) return true;
    return now.isAfter(entry.lastAttemptAt!.add(backoffFor(entry.attempts)));
  }

  /// Pushes every due entry, oldest first.
  ///
  /// Re-entrant calls are ignored: a connectivity event firing while a drain is
  /// already running must not double-send.
  Future<SyncReport> drain({DateTime? now}) async {
    if (_draining) return const SyncReport(skipped: true);
    _draining = true;
    final at = now ?? DateTime.now();

    var accepted = 0;
    var failed = 0;
    var parked = 0;

    try {
      final queue = await store.pending();
      _emit(SyncProgress(total: queue.length, completed: 0));

      for (final entry in queue) {
        if (!isDue(entry, at)) {
          // Still backing off. Stop rather than skip ahead — a later entry may
          // depend on this one having landed.
          break;
        }

        // An entry with no idempotency key cannot be retried safely. Park it
        // rather than risk a double charge.
        if (entry.idempotencyKey.isEmpty) {
          await store.update(entry.copyWith(
            state: OutboxState.parked,
            lastError: 'Missing idempotency key',
          ));
          parked++;
          continue;
        }

        SyncOutcome outcome;
        try {
          outcome = await push(entry);
        } catch (e) {
          outcome = SyncOutcome.retry;
        }

        switch (outcome) {
          case SyncOutcome.accepted:
            await store.remove(entry.id);
            accepted++;
            _emit(SyncProgress(total: queue.length, completed: accepted));
          case SyncOutcome.park:
            await store.update(entry.copyWith(
              state: OutboxState.parked,
              attempts: entry.attempts + 1,
              lastAttemptAt: at,
              lastError: 'Rejected by server',
            ));
            parked++;
          case SyncOutcome.retry:
            final attempts = entry.attempts + 1;
            if (attempts >= maxAttempts) {
              // Park instead of blocking the queue forever.
              await store.update(entry.copyWith(
                state: OutboxState.parked,
                attempts: attempts,
                lastAttemptAt: at,
                lastError: 'Gave up after $attempts attempts',
              ));
              parked++;
            } else {
              await store.update(entry.copyWith(
                attempts: attempts,
                lastAttemptAt: at,
                lastError: 'Retrying',
              ));
              failed++;
              // Stop the drain: the entries behind this one may depend on it,
              // and hammering a server that just failed helps nobody.
              return SyncReport(accepted: accepted, failed: failed, parked: parked);
            }
        }
      }
    } finally {
      _draining = false;
    }

    return SyncReport(accepted: accepted, failed: failed, parked: parked);
  }

  void _emit(SyncProgress p) {
    if (!_progress.isClosed) _progress.add(p);
  }

  Future<void> dispose() async => _progress.close();
}

class SyncProgress {
  const SyncProgress({required this.total, required this.completed});
  final int total;
  final int completed;
  double get fraction => total == 0 ? 1 : completed / total;
}

class SyncReport {
  const SyncReport({
    this.accepted = 0,
    this.failed = 0,
    this.parked = 0,
    this.skipped = false,
  });

  final int accepted;
  final int failed;
  final int parked;

  /// True when a drain was already running.
  final bool skipped;

  bool get madeProgress => accepted > 0;

  /// Parked entries represent money taken from a customer that the server does
  /// not know about. The UI must surface this, not bury it.
  bool get needsAttention => parked > 0;
}

/// Builds outbox entries with the right idempotency keys.
///
/// Centralised so no call site can forget one — an entry without a key is
/// unsafe to retry and gets parked.
class OutboxFactory {
  const OutboxFactory({required this.deviceCode});

  /// Station identifier, so keys from two devices can never collide.
  final String deviceCode;

  String _key(String prefix, String seed) => '$deviceCode-$prefix-$seed';

  OutboxEntry createOrder({
    required String localId,
    required Map<String, dynamic> body,
    required DateTime createdAt,
  }) {
    final key = _key('ord', localId);
    return OutboxEntry(
      id: localId,
      kind: OutboxKind.createOrder,
      idempotencyKey: key,
      payload: {...body, 'client_order_id': key},
      createdAt: createdAt,
      orderId: localId,
    );
  }

  OutboxEntry settleOrder({
    required String localId,
    required String orderId,
    required PaymentMethod method,
    required DateTime createdAt,
    String? billNumber,
    String? customerPhone,
  }) {
    final key = _key('pay', localId);
    return OutboxEntry(
      id: localId,
      kind: OutboxKind.settleOrder,
      idempotencyKey: key,
      payload: {
        'payment_method': method.wire,
        'client_payment_id': key,
        if (billNumber != null) 'offline_bill_number': billNumber,
        if (customerPhone != null) 'customer_phone': customerPhone,
      },
      createdAt: createdAt,
      orderId: orderId,
      billNumber: billNumber,
    );
  }
}
