import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_core/swadlink_core.dart';
import '../providers.dart';
import 'waiter_shell.dart';

final waiterOrdersProvider = FutureProvider.autoDispose<List<Order>>((ref) => ref.watch(orderServiceProvider).list(limit: 100));
class OrderListScreen extends ConsumerWidget {
  const OrderListScreen({super.key});
  @override Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(waiterOrdersProvider);
    return Scaffold(appBar: const WaiterHeader(title: 'Orders'), body: async.when(loading: () => const Center(child: CircularProgressIndicator()), error: (_, _) => const Center(child: Text('Could not load orders. Pull to retry.')), data: (orders) => RefreshIndicator(onRefresh: () async => ref.invalidate(waiterOrdersProvider), child: ListView.builder(padding: const EdgeInsets.all(12), itemCount: orders.length, itemBuilder: (_, i) { final o = orders[i]; return Card(child: ExpansionTile(title: Text(o.tableLabel), subtitle: Text('${o.itemCount} items · ${_label(o.status)}'), children: [for (final item in o.items) ListTile(dense: true, title: Text('${item.quantity} × ${item.displayName}'), subtitle: item.specialInstructions == null ? null : Text(item.specialInstructions!)), Padding(padding: const EdgeInsets.all(12), child: Wrap(spacing: 8, runSpacing: 8, children: [OutlinedButton.icon(onPressed: o.isActive ? () => context.push('/orders/${o.id}/append') : null, icon: const Icon(Icons.add), label: const Text('Add kitchen ticket')), if (o.status == OrderStatus.pending) TextButton.icon(onPressed: () => _cancel(context, ref, o), icon: const Icon(Icons.cancel_outlined), label: const Text('Cancel')), SizedBox(width: MediaQuery.sizeOf(context).width, child: Row(children: [for (final status in [OrderStatus.pending,OrderStatus.confirmed,OrderStatus.preparing,OrderStatus.ready,OrderStatus.served]) Expanded(child: Column(children: [Icon(o.status.index >= status.index ? Icons.check_circle : Icons.radio_button_unchecked, size: 18), Text(_label(status), style: const TextStyle(fontSize: 9))]))]))]))])); }))));
  }
  Future<void> _cancel(BuildContext context, WidgetRef ref, Order order) async {
    final controller = TextEditingController();
    final reason = await showDialog<String>(context: context, builder: (ctx) => AlertDialog(title: const Text('Cancel before kitchen acceptance'), content: TextField(controller: controller, autofocus: true, maxLines: 3, decoration: const InputDecoration(labelText: 'Reason', hintText: 'Required')), actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Keep order')), FilledButton(onPressed: () => Navigator.pop(ctx, controller.text.trim()), child: const Text('Cancel order'))]));
    controller.dispose(); if (reason == null || reason.length < 3) return;
    await ref.read(orderServiceProvider).cancel(order.id, reason: reason); ref.invalidate(waiterOrdersProvider);
  }
  String _label(OrderStatus s) => switch(s) { OrderStatus.pending => 'Sent', OrderStatus.confirmed => 'Accepted', OrderStatus.preparing => 'Preparing', OrderStatus.ready => 'Ready', OrderStatus.served => 'Served', OrderStatus.cancelled => 'Cancelled', _ => s.wire };
}
