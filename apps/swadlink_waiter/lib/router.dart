import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'providers.dart';
import 'screens/login_screen.dart';
import 'screens/tables_screen_wrapper.dart';
import 'screens/orders_screen_wrapper.dart';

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
      GoRoute(
        path: '/tables',
        builder: (context, state) => const TablesScreenWrapper(),
      ),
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
