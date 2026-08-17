import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'providers.dart';
import 'screens/login_screen.dart';
import 'screens/account_screen.dart';
import 'screens/deep_link_setup_screen.dart';
import 'screens/home_screen.dart';
import 'screens/notifications_screen_wrapper.dart';
import 'screens/order_list_screen.dart';
import 'screens/opening_screen.dart';
import 'screens/orders_screen_wrapper.dart';
import 'screens/password_setup_screen.dart';
import 'screens/pos_home_screen.dart';
import 'screens/tables_screen_wrapper.dart';
import 'screens/waiter_shell.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authStateProvider);
  final forcePassword =
      ref.watch(currentUserProvider).valueOrNull?.forcePasswordChange ?? false;

  return GoRouter(
    initialLocation: '/opening',
    redirect: (context, state) {
      final isLoggingIn = state.uri.path == '/login';
      final isCafeSetup = state.uri.path == '/setup';
      if (state.uri.path == '/opening' || isCafeSetup) {
        return null;
      }

      if (!authState) {
        return isLoggingIn ? null : '/login';
      }

      if (isLoggingIn) {
        return '/pos';
      }
      if (forcePassword && state.uri.path != '/setup-password') {
        return '/setup-password';
      }

      return null;
    },
    routes: [
      GoRoute(path: '/opening', builder: (_, _) => const OpeningScreen()),
      GoRoute(
        path: '/setup',
        builder: (_, state) =>
            DeepLinkSetupScreen(code: state.uri.queryParameters['code'] ?? ''),
      ),
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(
        path: '/setup-password',
        builder: (_, _) => const PasswordSetupScreen(),
      ),
      GoRoute(
        path: '/orders/:orderId/append',
        builder: (_, state) =>
            PosHomeScreen(appendOrderId: state.pathParameters['orderId']),
      ),

      // The two top-level destinations share a bottom bar, so alerts are
      // reachable from the floor view and vice versa.
      ShellRoute(
        builder: (context, state, child) => WaiterShell(child: child),
        routes: [
          GoRoute(path: '/pos', builder: (_, _) => const PosHomeScreen()),
          GoRoute(path: '/home', builder: (_, _) => const HomeScreen()),
          GoRoute(path: '/orders', builder: (_, _) => const OrderListScreen()),
          GoRoute(
            path: '/alerts',
            builder: (context, state) => const NotificationsScreenWrapper(),
          ),
          GoRoute(path: '/account', builder: (_, _) => const AccountScreen()),
          GoRoute(
            path: '/tables',
            builder: (_, _) => const TablesScreenWrapper(),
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
