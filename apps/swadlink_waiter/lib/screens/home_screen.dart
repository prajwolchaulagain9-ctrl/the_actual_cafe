import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import '../providers.dart';
import 'notifications_screen_wrapper.dart';
import 'waiter_shell.dart';

final urgentOrdersProvider = FutureProvider.autoDispose<List<Order>>((ref) async {
  try { return (await ref.watch(orderServiceProvider).list(limit: 100)).where((o) => o.status == OrderStatus.ready).toList(); } catch (_) { return const []; }
});

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});
  @override Widget build(BuildContext context, WidgetRef ref) {
    final ready = ref.watch(urgentOrdersProvider).valueOrNull ?? const <Order>[];
    final alerts = ref.watch(notificationsProvider).valueOrNull?.where((n) => n.needsAcknowledgement).toList() ?? const <AppNotification>[];
    return Scaffold(appBar: const WaiterHeader(title: 'Home'), body: RefreshIndicator(onRefresh: () async { ref.invalidate(urgentOrdersProvider); ref.invalidate(notificationsProvider); }, child: ListView(padding: const EdgeInsets.all(16), children: [
      Text('Urgent work', style: Theme.of(context).textTheme.headlineSmall), const SizedBox(height: 8),
      if (ready.isEmpty && alerts.isEmpty) const SwadEmptyState(icon: Icons.check_circle_outline, title: 'Floor is under control', message: 'Ready orders and customer calls appear here.'),
      for (final alert in alerts) Card(child: ListTile(leading: const Icon(Icons.notifications_active), title: Text(alert.title), subtitle: Text(alert.message), trailing: FilledButton(onPressed: () => context.go('/alerts'), child: const Text('Handle')))),
      for (final order in ready) Card(child: ListTile(leading: const Icon(Icons.room_service), title: Text('${order.tableLabel} is ready'), subtitle: Text('${order.itemCount} items · ${order.waiterName ?? 'Unassigned'}'), trailing: order.waiterId == null ? FilledButton(onPressed: () async { await ref.read(orderServiceProvider).claim(order.id); ref.invalidate(urgentOrdersProvider); }, child: const Text('Claim')) : const Icon(Icons.chevron_right))),
    ])));
  }
}
