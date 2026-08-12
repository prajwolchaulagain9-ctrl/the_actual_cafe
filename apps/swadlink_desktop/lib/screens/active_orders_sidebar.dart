import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

/// The rail of active (unbilled) orders.
///
/// This is how a cashier settles a table a waiter opened, which is the most
/// common thing that happens at a till. Tapping an order calls
/// [onOrderSelected] with the full [Order], and the POS loads it into the cart.
class ActiveOrdersSidebar extends ConsumerWidget {
  const ActiveOrdersSidebar({
    super.key,
    required this.onOrderSelected,
    this.selectedOrderId,
  });

  final ValueChanged<Order> onOrderSelected;
  final String? selectedOrderId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final ordersAsync = ref.watch(activeOrdersProvider);
    final count = ordersAsync.valueOrNull?.length ?? 0;

    return Container(
      width: SwadSizing.ordersRailWidth,
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(right: BorderSide(color: c.border)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            height: 48,
            padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: c.border)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: SwadSectionHeader(
                    label: 'Open tables',
                    icon: Icons.receipt_long_rounded,
                  ),
                ),
                if (count > 0)
                  Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: SwadSpacing.sm, vertical: 2),
                    decoration: BoxDecoration(
                      color: c.saffronLight,
                      borderRadius: BorderRadius.circular(SwadRadius.pill),
                    ),
                    child: Text(
                      '$count',
                      style: TextStyle(
                        fontSize: SwadType.micro,
                        fontWeight: FontWeight.w800,
                        color: c.saffronDark,
                        fontFeatures: SwadType.tabular,
                      ),
                    ),
                  ),
                const SizedBox(width: SwadSpacing.xs),
                IconButton(
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints.tightFor(
                      width: 28, height: 28),
                  iconSize: 15,
                  icon: const Icon(Icons.refresh_rounded),
                  tooltip: 'Refresh open tables',
                  onPressed: () => ref.invalidate(activeOrdersProvider),
                ),
              ],
            ),
          ),
          Expanded(
            child: ordersAsync.when(
              loading: () => const _RailSkeleton(),
              error: (err, _) => SwadEmptyState(
                icon: Icons.cloud_off_rounded,
                title: 'Cannot load orders',
                // Says what still works, because it does: a till that cannot
                // reach the server can still take and settle a counter sale.
                message: 'Tables opened by waiters are not visible offline. '
                    'New bills still work.',
                tone: StatusTone.danger,
                compact: true,
                action: OutlinedButton(
                  onPressed: () => ref.invalidate(activeOrdersProvider),
                  child: const Text('Retry'),
                ),
              ),
              data: (orders) {
                if (orders.isEmpty) {
                  return const SwadEmptyState(
                    icon: Icons.check_circle_outline_rounded,
                    title: 'Nothing open',
                    message: 'Every table is settled.',
                    tone: StatusTone.success,
                    compact: true,
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.all(SwadSpacing.sm),
                  itemCount: orders.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: SwadSpacing.xs + 2),
                  itemBuilder: (context, i) {
                    final order = orders[i];
                    return _OrderTile(
                      order: order,
                      selected: order.id == selectedOrderId,
                      onTap: () => onOrderSelected(order),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// A single order in the rail.
class _OrderTile extends StatelessWidget {
  const _OrderTile({
    required this.order,
    required this.selected,
    required this.onTap,
  });

  final Order order;
  final bool selected;
  final VoidCallback onTap;

  /// How long this ticket has been open, in the coarsest useful unit.
  ///
  /// The number a cashier actually wants: a table open 90 minutes is a table to
  /// go and check on.
  String get _age {
    final minutes = DateTime.now().difference(order.createdAt).inMinutes;
    if (minutes < 1) return 'just now';
    if (minutes < 60) return '${minutes}m';
    final hours = minutes ~/ 60;
    return '${hours}h ${minutes % 60}m';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    final tone = switch (order.status) {
      OrderStatus.pending || OrderStatus.confirmed => StatusTone.info,
      OrderStatus.preparing => StatusTone.warning,
      OrderStatus.ready || OrderStatus.served => StatusTone.success,
      _ => StatusTone.neutral,
    };
    final resolved = c.toneOf(tone);

    return SwadCard(
      key: ValueKey('active-order-${order.id}'),
      selected: selected,
      onTap: onTap,
      padding: const EdgeInsets.all(SwadSpacing.sm + 2),
      semanticLabel: '${order.tableLabel}, ${order.itemCount} items, '
          '${Money.format(order.grandTotal)}, ${order.status.wire}',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 7,
                height: 7,
                decoration: BoxDecoration(
                  color: resolved.border,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: SwadSpacing.sm - 2),
              Expanded(
                child: Text(
                  order.tableLabel,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: SwadType.bodySmall,
                    fontWeight: FontWeight.w700,
                    color: c.ink,
                  ),
                ),
              ),
              Text(
                Money.format(order.grandTotal),
                style: SwadType.money(
                  size: SwadType.bodySmall,
                  color: selected ? c.saffronDark : c.ink,
                ),
              ),
            ],
          ),
          const SizedBox(height: 3),
          Padding(
            padding: const EdgeInsets.only(left: 14),
            child: Row(
              children: [
                Text(
                  '${order.itemCount} '
                  '${order.itemCount == 1 ? 'item' : 'items'}',
                  style: TextStyle(
                      fontSize: SwadType.micro, color: c.inkSoft),
                ),
                Text(' · ',
                    style: TextStyle(
                        fontSize: SwadType.micro, color: c.inkSoft)),
                Text(
                  _age,
                  style: TextStyle(
                    fontSize: SwadType.micro,
                    color: c.inkSoft,
                    fontFeatures: SwadType.tabular,
                  ),
                ),
                const Spacer(),
                Text(
                  order.status.wire.toUpperCase(),
                  style: TextStyle(
                    fontSize: SwadType.micro,
                    fontWeight: FontWeight.w800,
                    color: resolved.fg,
                    letterSpacing: 0.3,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Placeholder rows while the rail loads.
class _RailSkeleton extends StatelessWidget {
  const _RailSkeleton();

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return ListView.separated(
      padding: const EdgeInsets.all(SwadSpacing.sm),
      itemCount: 5,
      separatorBuilder: (_, _) => const SizedBox(height: SwadSpacing.xs + 2),
      itemBuilder: (_, _) => Container(
        padding: const EdgeInsets.all(SwadSpacing.sm + 2),
        decoration: BoxDecoration(
          color: c.paper,
          borderRadius: BorderRadius.circular(SwadRadius.lg),
          border: Border.all(color: c.border),
        ),
        child: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SwadSkeleton(width: 90, height: 12),
            SizedBox(height: SwadSpacing.sm - 2),
            SwadSkeleton(width: 60, height: 9),
          ],
        ),
      ),
    );
  }
}
