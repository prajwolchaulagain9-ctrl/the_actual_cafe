import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

// ── Providers ────────────────────────────────────────────────────────────────

/// Live notification list. Auto-refreshes every 30 s while the screen is open.
///
/// The waiter inbox is pressured: urgent escalations must surface fast. 30 s is
/// a reasonable balance between freshness and battery on a handset in a busy
/// service. Realtime pushes (FCM) will interrupt between polls when available.
final notificationsProvider = FutureProvider.autoDispose<List<AppNotification>>(
  (ref) async {
    // Extend keepAlive while the screen is open; the 30-s timeout restarts.
    final link = ref.keepAlive();
    Future.delayed(const Duration(seconds: 30), link.close);

    try {
      return await ref.watch(notificationServiceProvider).list();
    } catch (_) {
      // Offline or server error: show empty rather than a crash screen.
      return const [];
    }
  },
);

final realtimeAlertRefreshProvider = Provider.autoDispose<void>((ref) {
  final realtime = ref.watch(realtimeServiceProvider);
  final subscription = realtime.notificationEvents.listen((_) {
    ref.invalidate(notificationsProvider);
    ref.invalidate(unreadNotificationCountProvider);
  });
  ref.onDispose(subscription.cancel);
});

/// The id currently being acknowledged — drives the per-row busy indicator
/// inside [NotificationInbox].
final _busyIdProvider = StateProvider<String?>((ref) => null);

// ── Screen ───────────────────────────────────────────────────────────────────

/// Waiter alert inbox — wraps the pure-UI [NotificationInbox] widget from
/// swadlink_ui with the actual data providers and acknowledge calls.
class NotificationsScreenWrapper extends ConsumerWidget {
  const NotificationsScreenWrapper({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(realtimeAlertRefreshProvider);
    final notificationsAsync = ref.watch(notificationsProvider);
    final busyId = ref.watch(_busyIdProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Alerts'),
        actions: [
          IconButton(
            icon: const Icon(Icons.done_all),
            tooltip: 'Mark all read',
            onPressed: () async {
              try {
                await ref.read(notificationServiceProvider).markAllRead();
                ref.invalidate(notificationsProvider);
                // The bottom-bar badge reads a separate provider; without this
                // it keeps showing a count for alerts just cleared.
                ref.invalidate(unreadNotificationCountProvider);
              } catch (_) {
                // Best-effort: if the server is unreachable the list will just
                // be stale until the next refresh.
              }
            },
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: 'Refresh',
            onPressed: () {
              ref.invalidate(notificationsProvider);
              ref.invalidate(unreadNotificationCountProvider);
            },
          ),
        ],
      ),
      body: notificationsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, _) => SwadEmptyState(
          icon: Icons.cloud_off_rounded,
          title: 'Could not load alerts',
          message:
              'This needs a connection. Urgent alerts still arrive as '
              'phone notifications.',
          tone: StatusTone.danger,
          action: OutlinedButton(
            onPressed: () => ref.invalidate(notificationsProvider),
            child: const Text('Retry'),
          ),
        ),
        data: (notifications) => RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(notificationsProvider);
            ref.invalidate(unreadNotificationCountProvider);
          },
          child: NotificationInbox(
            notifications: notifications,
            busyId: busyId,
            onAcknowledge: (n) async {
              ref.read(_busyIdProvider.notifier).state = n.id;
              try {
                await ref.read(notificationServiceProvider).acknowledge(n.id);
                ref.invalidate(notificationsProvider);
                ref.invalidate(unreadNotificationCountProvider);
              } catch (_) {
                // Acknowledge failure is non-fatal — the item will reappear on
                // the next refresh, which is the correct safe fallback.
              } finally {
                ref.read(_busyIdProvider.notifier).state = null;
              }
            },
          ),
        ),
      ),
    );
  }
}

// ── Unread badge ─────────────────────────────────────────────────────────────

/// Count of notifications that still need acknowledgement. Drives the badge on
/// the bottom-bar Alerts tab and on the order screen's bell.
///
/// Refreshes every 60 s (less aggressive than the inbox itself, since this
/// provider is always alive — not just while the inbox is open).
final unreadNotificationCountProvider = FutureProvider<int>((ref) async {
  final link = ref.keepAlive();
  Future.delayed(const Duration(minutes: 1), link.close);
  try {
    final list = await ref
        .read(notificationServiceProvider)
        .list(unreadOnly: true);
    return list.where((n) => n.needsAcknowledgement).length;
  } catch (_) {
    return 0;
  }
});
