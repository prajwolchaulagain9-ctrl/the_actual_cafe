import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';
import '../widgets/widgets.dart';

/// The floor view a waiter works from.
///
/// Optimised for glanceability rather than density: a waiter checks this while
/// walking, so status is carried by colour and the tap target is the whole tile.
class TablesScreen extends StatelessWidget {
  const TablesScreen({
    super.key,
    required this.tables,
    required this.onTableTap,
    this.isOnline = true,
    this.queuedCount = 0,
    this.loading = false,
    this.myStaffId,
  });

  final List<CafeTable> tables;
  final void Function(CafeTable table) onTableTap;
  final bool isOnline;
  final int queuedCount;
  final bool loading;

  /// When set, tables assigned to this staff member are marked. A waiter needs
  /// to find their own section fast.
  final String? myStaffId;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    if (loading) {
      return const Center(child: CircularProgressIndicator());
    }

    // Group by floor so a multi-storey cafe does not present one flat grid.
    final byFloor = <String, List<CafeTable>>{};
    for (final t in tables) {
      byFloor.putIfAbsent(t.floor ?? 'Main', () => []).add(t);
    }
    final floors = byFloor.keys.toList()..sort();

    return Column(
      children: [
        ConnectionBanner(isOnline: isOnline, queuedCount: queuedCount),
        Expanded(
          child: tables.isEmpty
              ? Center(
                  child: Text('No tables set up yet',
                      style: TextStyle(color: c.inkSoft)),
                )
              : ListView(
                  padding: const EdgeInsets.all(SwadSpacing.md),
                  children: [
                    for (final floor in floors) ...[
                      if (floors.length > 1)
                        Padding(
                          padding: const EdgeInsets.symmetric(
                              vertical: SwadSpacing.sm),
                          child: Text(
                            floor,
                            style: TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                                color: c.inkSoft),
                          ),
                        ),
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        gridDelegate:
                            const SliverGridDelegateWithMaxCrossAxisExtent(
                          maxCrossAxisExtent: 160,
                          mainAxisExtent: 104,
                          crossAxisSpacing: SwadSpacing.sm,
                          mainAxisSpacing: SwadSpacing.sm,
                        ),
                        itemCount: byFloor[floor]!.length,
                        itemBuilder: (_, i) =>
                            _tile(context, byFloor[floor]![i]),
                      ),
                    ],
                  ],
                ),
        ),
      ],
    );
  }

  Widget _tile(BuildContext context, CafeTable table) {
    final c = context.swad;
    final mine = myStaffId != null && table.assignedStaffId == myStaffId;

    final (bg, border) = switch (table.status) {
      TableStatus.available => (c.forestLight, c.forest),
      TableStatus.occupied => (c.turmericLight, c.turmeric),
      TableStatus.reserved => (c.saffronLight, c.saffron),
      TableStatus.cleaning => (c.paperDark, c.border),
      _ => (c.paperDark, c.border),
    };

    return Material(
      color: bg,
      borderRadius: BorderRadius.circular(SwadRadius.lg),
      child: InkWell(
        key: ValueKey('table-${table.id}'),
        onTap: () => onTableTap(table),
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        child: Container(
          padding: const EdgeInsets.all(SwadSpacing.md),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(SwadRadius.lg),
            border: Border.all(color: border, width: mine ? 2 : 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      table.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                          color: c.ink),
                    ),
                  ),
                  if (mine)
                    Icon(Icons.person, size: 14, color: c.saffronDark),
                ],
              ),
              Row(
                children: [
                  Icon(Icons.people_outline, size: 13, color: c.inkSoft),
                  const SizedBox(width: 4),
                  Text('${table.capacity}',
                      style: TextStyle(fontSize: 12, color: c.inkSoft)),
                ],
              ),
              StatusPill.tableStatus(table.status),
            ],
          ),
        ),
      ),
    );
  }
}

/// The waiter's alert inbox.
///
/// Urgent, unacknowledged alerts sort to the top and stay visually distinct —
/// the list is read under pressure and the eye must land on the right row first.
class NotificationInbox extends StatelessWidget {
  const NotificationInbox({
    super.key,
    required this.notifications,
    required this.onAcknowledge,
    this.onTap,
    this.busyId,
  });

  final List<AppNotification> notifications;
  final void Function(AppNotification n) onAcknowledge;
  final void Function(AppNotification n)? onTap;

  /// Id currently being acknowledged, so the row can show progress.
  final String? busyId;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    if (notifications.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.notifications_none, size: 40, color: c.inkSoft),
            const SizedBox(height: SwadSpacing.sm),
            Text('Nothing needs attention',
                style: TextStyle(color: c.inkSoft)),
          ],
        ),
      );
    }

    // Urgent first, then unacknowledged, then newest. Sorted here rather than by
    // the caller so every screen showing alerts agrees on the order.
    final sorted = [...notifications]..sort((a, b) {
        if (a.isUrgent != b.isUrgent) return a.isUrgent ? -1 : 1;
        if (a.needsAcknowledgement != b.needsAcknowledgement) {
          return a.needsAcknowledgement ? -1 : 1;
        }
        return b.createdAt.compareTo(a.createdAt);
      });

    return ListView.separated(
      padding: const EdgeInsets.all(SwadSpacing.md),
      itemCount: sorted.length,
      separatorBuilder: (_, __) => const SizedBox(height: SwadSpacing.sm),
      itemBuilder: (_, i) => _row(context, sorted[i]),
    );
  }

  Widget _row(BuildContext context, AppNotification n) {
    final c = context.swad;
    final urgent = n.isUrgent && n.needsAcknowledgement;
    final busy = busyId == n.id;

    return Container(
      key: ValueKey('notification-${n.id}'),
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        color: urgent ? c.crimsonLight : c.paperDark,
        borderRadius: BorderRadius.circular(SwadRadius.md),
        border: Border.all(color: urgent ? c.crimson : c.border),
      ),
      child: Row(
        children: [
          Icon(
            urgent ? Icons.priority_high : Icons.notifications,
            size: 18,
            color: urgent ? c.crimson : c.inkSoft,
          ),
          const SizedBox(width: SwadSpacing.md),
          Expanded(
            child: GestureDetector(
              onTap: onTap == null ? null : () => onTap!(n),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    n.title,
                    style: TextStyle(
                        fontWeight: FontWeight.bold, fontSize: 13, color: c.ink),
                  ),
                  Text(n.message,
                      style: TextStyle(fontSize: 12, color: c.inkSoft)),
                  if (n.escalated)
                    const Padding(
                      padding: EdgeInsets.only(top: SwadSpacing.xs),
                      child: StatusPill(
                          label: 'ESCALATED', tone: StatusTone.danger),
                    ),
                ],
              ),
            ),
          ),
          if (n.needsAcknowledgement)
            FilledButton(
              key: ValueKey('ack-${n.id}'),
              onPressed: busy ? null : () => onAcknowledge(n),
              style: FilledButton.styleFrom(
                minimumSize: const Size(0, 40),
                padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
              ),
              child: busy
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Got it'),
            )
          else
            Icon(Icons.check_circle, size: 18, color: c.forest),
        ],
      ),
    );
  }
}

/// The kitchen display: live tickets, largest text the space allows.
class KitchenScreen extends StatelessWidget {
  const KitchenScreen({
    super.key,
    required this.orders,
    required this.onItemReady,
    required this.onOrderReady,
    this.isOnline = true,
    this.loading = false,
  });

  final List<Order> orders;
  final void Function(Order order, OrderItem item) onItemReady;
  final void Function(Order order) onOrderReady;
  final bool isOnline;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    if (loading) return const Center(child: CircularProgressIndicator());

    // Oldest first: the ticket that has waited longest is the one to cook next.
    final queue = [...orders]..sort((a, b) => a.createdAt.compareTo(b.createdAt));

    return Column(
      children: [
        ConnectionBanner(isOnline: isOnline),
        Expanded(
          child: queue.isEmpty
              ? Center(
                  child: Text('No tickets',
                      style: TextStyle(color: c.inkSoft, fontSize: 16)),
                )
              : GridView.builder(
                  padding: const EdgeInsets.all(SwadSpacing.md),
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 320,
                    mainAxisExtent: 260,
                    crossAxisSpacing: SwadSpacing.md,
                    mainAxisSpacing: SwadSpacing.md,
                  ),
                  itemCount: queue.length,
                  itemBuilder: (_, i) => _ticket(context, queue[i]),
                ),
        ),
      ],
    );
  }

  Widget _ticket(BuildContext context, Order order) {
    final c = context.swad;
    return Container(
      key: ValueKey('ticket-${order.id}'),
      decoration: BoxDecoration(
        color: c.paper,
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        border: Border.all(color: c.border),
        boxShadow: SwadShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(SwadSpacing.md),
            decoration: BoxDecoration(
              color: c.paperDark,
              borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(SwadRadius.lg)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    order.tableLabel,
                    style: TextStyle(
                        fontWeight: FontWeight.bold, fontSize: 18, color: c.ink),
                  ),
                ),
                StatusPill.orderStatus(order.status),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(SwadSpacing.md),
              children: [
                for (final item in order.items)
                  Padding(
                    padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${item.quantity} x ${item.displayName}',
                                style: TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 15,
                                    color: c.ink),
                              ),
                              if (item.specialInstructions?.isNotEmpty ?? false)
                                Text(
                                  item.specialInstructions!,
                                  style: TextStyle(
                                      fontSize: 12,
                                      color: c.crimson,
                                      fontWeight: FontWeight.bold),
                                ),
                            ],
                          ),
                        ),
                        if (item.status != OrderItemStatus.ready)
                          IconButton(
                            key: ValueKey('item-ready-${item.id}'),
                            onPressed: () => onItemReady(order, item),
                            icon: const Icon(Icons.check_circle_outline),
                            iconSize: 22,
                            color: c.forest,
                          )
                        else
                          Icon(Icons.check_circle, size: 22, color: c.forest),
                      ],
                    ),
                  ),
                if (order.kitchenNotes?.isNotEmpty ?? false)
                  Container(
                    padding: const EdgeInsets.all(SwadSpacing.sm),
                    decoration: BoxDecoration(
                      color: c.turmericLight,
                      borderRadius: BorderRadius.circular(SwadRadius.sm),
                    ),
                    child: Text(
                      order.kitchenNotes!,
                      style: TextStyle(
                          fontSize: 12,
                          color: c.turmeric,
                          fontWeight: FontWeight.bold),
                    ),
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(SwadSpacing.md),
            child: FilledButton(
              key: ValueKey('order-ready-${order.id}'),
              onPressed: () => onOrderReady(order),
              child: const Text('All ready'),
            ),
          ),
        ],
      ),
    );
  }
}
