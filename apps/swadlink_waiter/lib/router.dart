import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'providers.dart';
import 'screens/login_screen.dart';
import 'screens/notifications_screen_wrapper.dart';
import 'screens/orders_screen_wrapper.dart';
import 'screens/tables_screen_wrapper.dart';
import 'screens/waiter_shell.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authStateProvider);

  return GoRouter(
    initialLocation: '/tables',
    redirect: (context, state) {
      final isLoggingIn = state.uri.path == '/login';

      if (!authState) {
        return isLoggingIn ? null : '/login';
      }

      if (isLoggingIn) {
        return '/tables';
      }

      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),

      // The two top-level destinations share a bottom bar, so alerts are
      // reachable from the floor view and vice versa.
      ShellRoute(
        builder: (context, state, child) => WaiterShell(child: child),
        routes: [
          GoRoute(
            path: '/tables',
            builder: (context, state) => const TablesScreenWrapper(),
          ),
          GoRoute(
            path: '/notifications',
            builder: (context, state) => const NotificationsScreenWrapper(),
          ),
        ],
      ),

      // Deliberately OUTSIDE the shell. This screen owns an unsaved cart in
      // local state, and a shell swap rebuilds its child — so putting it in the
      // bar would let a tab tap silently discard a half-taken order. It carries
      // its own badged bell instead (WaiterAlertBell).
      GoRoute(
        // Taking an order for a table, so the param is a table id.
        path: '/tables/:tableId/order',
        builder: (context, state) {
          final tableId = state.pathParameters['tableId']!;
          return OrdersScreenWrapper(tableId: tableId);
        },
      ),
    ],
  );
});
