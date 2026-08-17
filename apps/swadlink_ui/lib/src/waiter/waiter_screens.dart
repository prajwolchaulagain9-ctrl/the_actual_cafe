import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';
import '../widgets/primitives.dart';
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
              ? const SwadEmptyState(
                  icon: Icons.table_restaurant_outlined,
                  // Asserted verbatim by waiter_screens_test.dart.
                  title: 'No tables set up yet',
                  message: 'Ask a manager to add tables in the admin panel.',
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(SwadSpacing.md,
                      SwadSpacing.md, SwadSpacing.md, SwadSpacing.xxl),
                  children: [
                    for (final floor in floors) ...[
                      if (floors.length > 1)
                        Padding(
                          padding: const EdgeInsets.only(
                              bottom: SwadSpacing.sm, top: SwadSpacing.xs),
                          child: Row(
                            children: [
                              Icon(Icons.stairs_outlined,
                                  size: 13, color: context.swad.inkSoft),
                              const SizedBox(width: SwadSpacing.xs + 2),
                              // Plain floor name: the test looks for it exactly.
                              Text(
                                floor,
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: SwadType.overline,
                                  letterSpacing: 1.1,
                                  color: context.swad.inkSoft,
                                ),
                              ),
                            ],
                          ),
                        ),
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        gridDelegate:
                            const SliverGridDelegateWithMaxCrossAxisExtent(
                          maxCrossAxisExtent: 172,
                          // Taller than before: the tile now carries a status
                          // band, and a squeezed pill was the first thing to
                          // overflow on a small phone.
                          mainAxisExtent: 118,
                          crossAxisSpacing: SwadSpacing.sm + 2,
                          mainAxisSpacing: SwadSpacing.sm + 2,
                        ),
                        itemCount: byFloor[floor]!.length,
                        itemBuilder: (_, i) => _TableTile(
                          table: byFloor[floor]![i],
                          mine: myStaffId != null &&
                              byFloor[floor]![i].assignedStaffId == myStaffId,
                          onTap: () => onTableTap(byFloor[floor]![i]),
                        ),
                      ),
                      const SizedBox(height: SwadSpacing.md),
                    ],
                  ],
                ),
        ),
      ],
    );
  }
}

/// One table on the floor plan.
///
/// The status band down the left edge is the point: a waiter crossing the room
/// reads the colour before the words, and a band survives at a glance angle
/// where a small pill does not.
class _TableTile extends StatelessWidget {
  const _TableTile({
    required this.table,
    required this.mine,
    required this.onTap,
  });

  final CafeTable table;
  final bool mine;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    final tone = switch (table.status) {
      TableStatus.available => StatusTone.success,
      TableStatus.occupied => StatusTone.warning,
      TableStatus.reserved => StatusTone.info,
      _ => StatusTone.neutral,
    };
    final resolved = c.toneOf(tone);

    return Material(
      color: resolved.bg,
      borderRadius: BorderRadius.circular(SwadRadius.lg),
      child: InkWell(
        key: ValueKey('table-${table.id}'),
        onTap: onTap,
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(SwadRadius.lg),
            border: Border.all(
              color: mine ? c.saffron : resolved.border.withValues(alpha: 0.45),
              width: mine ? 2 : 1,
            ),
          ),
          child: Row(
            children: [
              // The status band.
              Container(width: 5, color: resolved.border),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(SwadSpacing.md - 2),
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
                                fontWeight: FontWeight.w700,
                                fontSize: 18,
                                color: c.ink,
                                letterSpacing: -0.2,
                              ),
                            ),
                          ),
                          // Icons.person is asserted by the test as the
                          // "my section" marker.
                          if (mine)
                            Icon(Icons.person, size: 14, color: c.saffronDark),
                        ],
                      ),
                      Row(
                        children: [
                          Icon(Icons.people_outline,
                              size: 13, color: c.inkSoft),
                          const SizedBox(width: 4),
                          Text(
                            '${table.capacity}',
                            style: TextStyle(
                                fontSize: SwadType.caption, color: c.inkSoft),
                          ),
                          if (table.assignedStaffName != null && !mine) ...[
                            Text(' · ',
                                style: TextStyle(
                                    fontSize: SwadType.caption,
                                    color: c.inkSoft)),
                            Flexible(
                              child: Text(
                                table.assignedStaffName!,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                    fontSize: SwadType.overline,
                                    color: c.inkSoft),
                              ),
                            ),
                          ],
                        ],
                      ),
                      StatusPill.tableStatus(table.status),
                    ],
                  ),
                ),
              ),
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
    if (notifications.isEmpty) {
      return const SwadEmptyState(
        icon: Icons.notifications_none_rounded,
        // Asserted verbatim by waiter_screens_test.dart.
        title: 'Nothing needs attention',
        message: 'Calls from tables and kitchen updates land here.',
        tone: StatusTone.success,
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
      padding: const EdgeInsets.fromLTRB(
          SwadSpacing.md, SwadSpacing.md, SwadSpacing.md, SwadSpacing.xxl),
      itemCount: sorted.length,
      separatorBuilder: (context, index) =>
          const SizedBox(height: SwadSpacing.sm),
      itemBuilder: (_, i) => _row(context, sorted[i]),
    );
  }

  Widget _row(BuildContext context, AppNotification n) {
    final c = context.swad;
    final urgent = n.isUrgent && n.needsAcknowledgement;
    final busy = busyId == n.id;
    final handled = !n.needsAcknowledgement;

    final tone = urgent
        ? StatusTone.danger
        : (handled ? StatusTone.neutral : StatusTone.info);
    final resolved = c.toneOf(tone);
    final borderColor =
        urgent ? c.crimson : (handled ? c.border : resolved.border);

    return Container(
      key: ValueKey('notification-${n.id}'),
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        // A handled alert recedes to the plain surface; anything still needing a
        // waiter keeps its tint. The list is read under pressure, and the eye
        // has to land on the row that still wants something.
        color: handled ? c.paper : resolved.bg,
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        border: Border(
          top: BorderSide(color: borderColor),
          right: BorderSide(color: borderColor),
          bottom: BorderSide(color: borderColor),
          // A thick left edge rather than a child band: a Row with
          // crossAxisAlignment.stretch inside a ListView has unbounded height
          // and renders nothing at all. A border needs no height to resolve.
          left: BorderSide(
            color: handled ? c.border : resolved.border,
            width: urgent ? 5 : 4,
          ),
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: handled ? c.paperDark : resolved.bg,
              borderRadius: BorderRadius.circular(SwadRadius.sm),
            ),
            child: Icon(
              // Icons.priority_high marks an urgent alert; the test looks for
              // it by name.
              urgent ? Icons.priority_high : Icons.notifications,
              size: 17,
              color: handled ? c.inkSoft : resolved.fg,
            ),
          ),
          const SizedBox(width: SwadSpacing.md - 2),
          Expanded(
            child: GestureDetector(
              onTap: onTap == null ? null : () => onTap!(n),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    n.title,
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: SwadType.bodySmall,
                      color: c.ink,
                    ),
                  ),
                  const SizedBox(height: 1),
                  Text(
                    n.message,
                    style: TextStyle(
                      fontSize: SwadType.caption,
                      color: c.inkSoft,
                      height: 1.4,
                    ),
                  ),
                  if (n.escalated)
                    const Padding(
                      padding: EdgeInsets.only(top: SwadSpacing.xs + 2),
                      child: StatusPill(
                          label: 'ESCALATED', tone: StatusTone.danger),
                    ),
                  if (handled && n.acknowledgedByName != null)
                    Padding(
                      padding: const EdgeInsets.only(top: SwadSpacing.xs + 2),
                      child: Text(
                        'Handled by ${n.acknowledgedByName}',
                        style: TextStyle(
                          fontSize: SwadType.caption,
                          color: c.forest,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(width: SwadSpacing.sm),
          if (n.needsAcknowledgement)
            FilledButton(
              key: ValueKey('ack-${n.id}'),
              onPressed: busy ? null : () => onAcknowledge(n),
              style: FilledButton.styleFrom(
                backgroundColor: urgent ? c.crimson : null,
                // Comfortably past the 48dp minimum: this is tapped in a hurry,
                // often one-handed.
                minimumSize: const Size(0, SwadSizing.minTouchTarget),
                padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.lg),
              ),
              child: busy
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Got it'),
            )
          else
            // Icons.check_circle is the test's marker for a handled row.
            Icon(Icons.check_circle, size: 20, color: c.forest),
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
    final queue = [...orders]
      ..sort((a, b) => a.createdAt.compareTo(b.createdAt));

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
                        fontWeight: FontWeight.bold,
                        fontSize: 18,
                        color: c.ink),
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
