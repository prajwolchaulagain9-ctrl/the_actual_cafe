import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';
import '../sync/connectivity_watcher.dart';
import 'notifications_screen_wrapper.dart';

/// Persistent chrome for the waiter's top-level screens.
///
/// The app previously reached alerts through a single bell in the Tables app bar.
/// That bell is gone the moment a waiter opens a table to take an order — and
/// call-waiter alerts deliberately bypass Do Not Disturb precisely because they
/// are time-critical, so being unable to see one mid-order was the worst
/// navigation hole in the app.
///
/// A bottom bar makes both destinations reachable from either. The order screen
/// is still pushed on top (it owns unsaved cart state that a shell swap would
/// discard) and carries its own badged bell — see [WaiterAlertBell].
class WaiterShell extends ConsumerStatefulWidget {
  const WaiterShell({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<WaiterShell> createState() => _WaiterShellState();
}

class _WaiterShellState extends ConsumerState<WaiterShell> {
  StreamSubscription<RealtimeEvent>? _alertSubscription;

  /// Five primary operational destinations, in bar order.
  static const _destinations = [
    (path: '/pos', label: 'POS', icon: Icons.add_shopping_cart_rounded),
    (path: '/home', label: 'Home', icon: Icons.home_rounded),
    (path: '/orders', label: 'Orders', icon: Icons.receipt_long_rounded),
    (path: '/alerts', label: 'Alerts', icon: Icons.notifications_rounded),
    (path: '/account', label: 'Account', icon: Icons.person_rounded),
  ];

  @override
  void initState() {
    super.initState();
    final realtime = ref.read(realtimeServiceProvider);
    _alertSubscription = realtime.notificationEvents.listen(_showAlertBanner);
    realtime.connect();
  }

  void _showAlertBanner(RealtimeEvent event) {
    ref.invalidate(notificationsProvider);
    ref.invalidate(unreadNotificationCountProvider);
    if (!mounted || event.name == 'notification:acknowledged') return;
    final title = event.data['title']?.toString() ?? 'New operational alert';
    final message = event.data['message']?.toString();
    final route = event.orderId != null
        ? '/orders'
        : event.name.contains('call_waiter')
        ? '/alerts'
        : '/home';
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          behavior: SnackBarBehavior.floating,
          content: Text(
            message == null || message.isEmpty ? title : '$title\n$message',
          ),
          action: SnackBarAction(
            label: 'View',
            onPressed: () => context.go(route),
          ),
        ),
      );
  }

  @override
  void dispose() {
    _alertSubscription?.cancel();
    ref.read(realtimeServiceProvider).disconnect();
    super.dispose();
  }

  int _indexFor(String location) {
    // startsWith, not ==: /tables/:id/order still belongs to Tables if the
    // shell ever hosts it.
    for (final (i, dest) in _destinations.indexed) {
      if (location.startsWith(dest.path)) return i;
    }
    return 0;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final location = GoRouterState.of(context).uri.path;
    final index = _indexFor(location);
    final unread = ref.watch(unreadNotificationCountProvider).valueOrNull ?? 0;
    ref.listen<String?>(pendingNotificationRouteProvider, (_, route) {
      if (route != null && route != location) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (context.mounted) context.go(route);
          ref.read(pendingNotificationRouteProvider.notifier).state = null;
        });
      }
    });

    return Scaffold(
      body: widget.child,
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: c.border)),
        ),
        child: NavigationBar(
          selectedIndex: index,
          onDestinationSelected: (i) {
            if (i == index) return;
            // go, not push: these are peer destinations, and pushing them would
            // build a back stack of tab switches.
            context.go(_destinations[i].path);
          },
          destinations: [
            for (final (i, dest) in _destinations.indexed)
              NavigationDestination(
                icon: dest.path == '/alerts'
                    ? _WithBadge(count: unread, child: Icon(dest.icon))
                    : Icon(dest.icon),
                label: dest.label,
                tooltip: dest.label,
                selectedIcon: dest.path == '/alerts'
                    ? _WithBadge(count: unread, child: Icon(dest.icon))
                    : Icon(dest.icon),
                // Silences the analyzer's unused-variable warning on `i` while
                // keeping the indexed loop readable.
                key: ValueKey('waiter-nav-$i'),
              ),
          ],
        ),
      ),
    );
  }
}

/// A badged bell for screens outside the shell.
///
/// The order screen is pushed above the bottom bar, so without this a waiter
/// taking an order has no way to see that a table is calling.
class WaiterAlertBell extends ConsumerWidget {
  const WaiterAlertBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(unreadNotificationCountProvider).valueOrNull ?? 0;

    return IconButton(
      key: const ValueKey('alert-bell'),
      tooltip: unread > 0
          ? '$unread ${unread == 1 ? 'alert needs' : 'alerts need'} attention'
          : 'Alerts',
      icon: _WithBadge(
        count: unread,
        child: const Icon(Icons.notifications_outlined),
      ),
      // push, so returning lands back on the order in progress rather than
      // resetting to the floor view and losing the cart.
      onPressed: () => context.push('/alerts'),
    );
  }
}

/// A count badge on any icon.
class _WithBadge extends StatelessWidget {
  const _WithBadge({required this.count, required this.child});

  final int count;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (count == 0) return child;
    final c = context.swad;

    return Stack(
      clipBehavior: Clip.none,
      children: [
        child,
        Positioned(
          top: -4,
          right: -6,
          child: IgnorePointer(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
              constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
              decoration: BoxDecoration(
                color: c.crimson,
                borderRadius: BorderRadius.circular(SwadRadius.pill),
                // Ring in the surface colour so the badge stays legible when it
                // overlaps the icon's own strokes.
                border: Border.all(color: c.paper, width: 1.5),
              ),
              child: Text(
                count > 9 ? '9+' : '$count',
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: SwadType.micro,
                  fontWeight: FontWeight.w800,
                  height: 1.25,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// The shift header: who is signed in, whether the handset is online, and how
/// many orders are still queued.
///
/// Replaces a bare "Tables" title. A waiter needs to know their own name is on
/// the orders they are sending, and a growing queue is the one thing that must
/// never be silent.
class WaiterHeader extends ConsumerWidget implements PreferredSizeWidget {
  const WaiterHeader({super.key, required this.title});

  final String title;

  @override
  Size get preferredSize => const Size.fromHeight(64);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final user = ref.watch(currentUserProvider).valueOrNull;
    final online = ref.watch(connectivityStateProvider);
    final queued = ref.watch(outboxPendingCountProvider);

    return AppBar(
      toolbarHeight: 64,
      backgroundColor: c.paper,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shape: Border(bottom: BorderSide(color: c.border)),
      titleSpacing: SwadSpacing.lg,
      title: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontFamily: SwadType.display,
                    package: SwadType.package,
                    fontFamilyFallback: SwadType.fallback,
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    fontVariations: const [FontVariation('wght', 700)],
                    color: c.ink,
                    letterSpacing: -0.3,
                  ),
                ),
                Row(
                  children: [
                    // Before /auth/me resolves there is no name to show, and a
                    // placeholder that looks like a name would be worse.
                    if (user != null)
                      Flexible(
                        child: Text(
                          user.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: SwadType.overline,
                            fontWeight: FontWeight.w600,
                            color: c.inkSoft,
                          ),
                        ),
                      ),
                    if (!online) ...[
                      if (user != null)
                        Text(
                          ' · ',
                          style: TextStyle(
                            fontSize: SwadType.overline,
                            color: c.inkSoft,
                          ),
                        ),
                      Icon(Icons.wifi_off_rounded, size: 11, color: c.crimson),
                      const SizedBox(width: 3),
                      Text(
                        queued > 0 ? '$queued queued' : 'Offline',
                        style: TextStyle(
                          fontSize: SwadType.overline,
                          fontWeight: FontWeight.w700,
                          color: c.crimson,
                        ),
                      ),
                    ] else if (queued > 0) ...[
                      if (user != null)
                        Text(
                          ' · ',
                          style: TextStyle(
                            fontSize: SwadType.overline,
                            color: c.inkSoft,
                          ),
                        ),
                      Icon(
                        Icons.cloud_upload_rounded,
                        size: 11,
                        color: c.turmeric,
                      ),
                      const SizedBox(width: 3),
                      Text(
                        '$queued syncing',
                        style: TextStyle(
                          fontSize: SwadType.overline,
                          fontWeight: FontWeight.w700,
                          color: c.turmeric,
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
      actions: [
        const _SignOutButton(),
        const SizedBox(width: SwadSpacing.sm),
      ],
    );
  }
}

/// Sign out, behind a confirmation.
///
/// Previously a single unguarded tap sitting next to the bell — one mis-tap
/// mid-shift and a waiter is back at the PIN pad. Worse if orders are queued:
/// they survive on the handset, but nobody is watching them drain.
class _SignOutButton extends ConsumerWidget {
  const _SignOutButton();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final queued = ref.watch(outboxPendingCountProvider);

    return IconButton(
      key: const ValueKey('sign-out'),
      icon: const Icon(Icons.logout_rounded, size: 20),
      tooltip: 'Sign out',
      onPressed: () async {
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: const Text('End your shift?'),
            content: Text(
              queued > 0
                  ? 'There ${queued == 1 ? 'is' : 'are'} still $queued '
                        '${queued == 1 ? 'order' : 'orders'} waiting to reach the '
                        'kitchen. They are saved on this phone and will send when '
                        'the connection returns — but nobody will be watching '
                        'until someone signs in again.'
                  : 'You will need your staff ID and PIN to sign back in.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(false),
                child: const Text('Stay signed in'),
              ),
              FilledButton(
                key: const ValueKey('confirm-sign-out'),
                onPressed: () => Navigator.of(dialogContext).pop(true),
                child: const Text('Sign out'),
              ),
            ],
          ),
        );
        if (!(confirmed ?? false)) return;

        await ref.read(authServiceProvider).logout();
        ref.read(authStateProvider.notifier).state = false;
      },
    );
  }
}
