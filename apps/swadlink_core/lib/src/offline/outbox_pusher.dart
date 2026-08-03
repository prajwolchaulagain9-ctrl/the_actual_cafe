import '../api/api_client.dart';
import '../api/api_exception.dart';
import 'outbox.dart';

/// Sends one queued mutation to the server.
///
/// **This is the most dangerous function in the codebase.** [SyncEngine] treats
/// [SyncOutcome.accepted] as proof the server has the mutation and then DELETES
/// the outbox row. Returning `accepted` on a path that did not actually reach the
/// server destroys a settled bill — money taken from a customer with no record
/// anywhere.
///
/// It lives in `swadlink_core` rather than in an app so the desktop and waiter
/// apps share ONE implementation. Two copies would drift, and a fix applied to
/// one would silently leave the other losing bills.
///
/// Contract: return [SyncOutcome.accepted] ONLY after a real 2xx.
///   * [SyncOutcome.retry] — transient; the row stays queued.
///   * [SyncOutcome.park]  — permanently rejected or unroutable; kept for a
///     human. Never dropped, because it represents money already taken.
///
/// Asserted directly by `apps/swadlink_waiter/test/outbox_pusher_test.dart`,
/// which drives it with a fake `HttpClientAdapter` and checks what reached the
/// wire. That test exists because an earlier pusher returned `accepted` for
/// settlements it never sent, with a clean `analyze` and ten passing tests.
Future<SyncOutcome> pushOutboxEntry({
  required OutboxEntry entry,
  required ApiClient api,
  required OutboxStore store,
}) async {
  try {
    switch (entry.kind) {
      case OutboxKind.createOrder:
        // client_order_id is already embedded in the payload by OutboxFactory,
        // so a replay returns the original order rather than a duplicate.
        final res = await api.postJson('/orders', body: entry.payload);
        // Remember the server id: the settle entry behind this one was queued
        // against the LOCAL order id, which the server has never seen. Without
        // this the settle would POST to /orders/<localId>/pay and 404 forever.
        final serverId = res['id'];
        if (serverId is String && serverId.isNotEmpty) {
          await _adoptServerOrderId(
            store: store,
            localOrderId: entry.orderId ?? entry.id,
            serverOrderId: serverId,
          );
        }
        return SyncOutcome.accepted;

      case OutboxKind.settleOrder:
        // Prefer the server id learned when the create entry synced; fall back
        // to orderId, which is already a server id for an order created while
        // online.
        final orderId = entry.serverOrderId ?? entry.orderId;
        if (orderId == null || orderId.isEmpty) {
          return SyncOutcome.park;
        }
        await api.postJson('/orders/$orderId/pay', body: entry.payload);
        return SyncOutcome.accepted;

      case OutboxKind.updateOrderStatus:
        final orderId = entry.serverOrderId ?? entry.orderId;
        if (orderId == null || orderId.isEmpty) return SyncOutcome.park;
        await api.patchJson('/orders/$orderId/status', body: entry.payload);
        return SyncOutcome.accepted;

      case OutboxKind.updateItemStatus:
        final orderId = entry.serverOrderId ?? entry.orderId;
        final itemId = entry.payload['item_id'];
        if (orderId == null || orderId.isEmpty || itemId is! String) {
          return SyncOutcome.park;
        }
        await api.patchJson(
          '/orders/$orderId/items/$itemId/status',
          body: {'status': entry.payload['status']},
        );
        return SyncOutcome.accepted;
    }
  } on ApiException catch (e) {
    // Retryable (network, 5xx, timeout) keeps the row queued. Anything else is
    // a permanent rejection — park it for a human rather than retry forever
    // and block every bill behind it.
    return e.isRetryable ? SyncOutcome.retry : SyncOutcome.park;
  } catch (_) {
    // Unknown failure: assume transient. Never assume success.
    return SyncOutcome.retry;
  }
}

/// Rewrites queued entries that reference [localOrderId] so they point at the
/// server's id once the create has synced.
///
/// FIFO means the create always lands before its settle, so by the time the
/// settle is pushed the mapping is known — but only if it was written down.
Future<void> _adoptServerOrderId({
  required OutboxStore store,
  required String localOrderId,
  required String serverOrderId,
}) async {
  final pending = await store.pending();
  for (final e in pending) {
    if ((e.orderId == localOrderId || e.id == localOrderId) &&
        e.serverOrderId == null) {
      await store.update(e.copyWith(serverOrderId: serverOrderId));
    }
  }
}
