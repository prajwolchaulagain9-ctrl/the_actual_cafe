import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

// ── Providers ───────────────────────────────────────────────────────────────

/// Today's shift snapshot. Auto-refreshes every 60 s while the screen is open.
final _shiftSummaryProvider =
    FutureProvider.autoDispose<ShiftSummary>((ref) async {
  final link = ref.keepAlive();
  Future.delayed(const Duration(minutes: 1), link.close);

  try {
    return await ref.watch(staffServiceProvider).shiftSummary();
  } catch (_) {
    return ShiftSummary.empty;
  }
});

/// Today's full order list for history and status tracking.
final _todayOrdersListProvider =
    FutureProvider.autoDispose<List<Order>>((ref) async {
  final link = ref.keepAlive();
  Future.delayed(const Duration(seconds: 30), link.close);

  try {
    // Fetch the most recent orders. Backend doesn't have a date filter yet,
    // so we get a wide window and filter client-side by today's local date.
    final all = await ref.watch(orderServiceProvider).list(limit: 200);
    final now = DateTime.now();
    return all.where((o) {
      // Convert UTC timestamps to local for proper day comparison.
      final local = o.createdAt.toLocal();
      return local.year == now.year &&
          local.month == now.month &&
          local.day == now.day;
    }).toList();
  } catch (_) {
    return const [];
  }
});

// ── Screen ───────────────────────────────────────────────────────────────────

/// Operational Today's Order History & Shift Summary screen.
class ShiftSummaryScreen extends ConsumerWidget {
  const ShiftSummaryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final summaryAsync = ref.watch(_shiftSummaryProvider);
    final ordersAsync = ref.watch(_todayOrdersListProvider);
    final isOnline = ref.watch(connectivityStateProvider);

    return Material(
      color: c.paperDark,
      child: Column(
        children: [
          _Header(
            isOnline: isOnline,
            onRefresh: () {
              ref.invalidate(_shiftSummaryProvider);
              ref.invalidate(_todayOrdersListProvider);
            },
          ),
          Expanded(
            child: summaryAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (e, _) => SwadEmptyState(
                icon: Icons.error_outline_rounded,
                title: 'Could not load shift data',
                message: e.toString(),
                tone: StatusTone.danger,
                action: OutlinedButton(
                  onPressed: () {
                    ref.invalidate(_shiftSummaryProvider);
                    ref.invalidate(_todayOrdersListProvider);
                  },
                  child: const Text('Retry'),
                ),
              ),
              data: (s) => _Body(
                summary: s,
                orders: ordersAsync.valueOrNull ?? const [],
                loadingOrders: ordersAsync.isLoading,
                isOnline: isOnline,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.isOnline, required this.onRefresh});

  final bool isOnline;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Container(
      padding: const EdgeInsets.fromLTRB(
          SwadSpacing.xl, SwadSpacing.lg, SwadSpacing.xl, SwadSpacing.lg),
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  "Today's Orders & Shift Summary",
                  style: TextStyle(
                    fontFamily: SwadType.display,
                    package: SwadType.package,
                    fontFamilyFallback: SwadType.fallback,
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    fontVariations: const [FontVariation('wght', 700)],
                    color: c.ink,
                    letterSpacing: -0.5,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Operational order history and shift metrics for the current business day.',
                  style:
                      TextStyle(fontSize: SwadType.bodySmall, color: c.inkSoft),
                ),
              ],
            ),
          ),
          if (!isOnline) ...[
            const StatusPill(
              label: 'FIGURES MAY BE STALE',
              tone: StatusTone.danger,
            ),
            const SizedBox(width: SwadSpacing.md),
          ],
          OutlinedButton.icon(
            onPressed: onRefresh,
            icon: const Icon(Icons.refresh_rounded, size: 16),
            label: const Text('Refresh'),
          ),
        ],
      ),
    );
  }
}

class _Body extends ConsumerStatefulWidget {
  const _Body({
    required this.summary,
    required this.orders,
    required this.loadingOrders,
    required this.isOnline,
  });

  final ShiftSummary summary;
  final List<Order> orders;
  final bool loadingOrders;
  final bool isOnline;

  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> {
  final _searchController = TextEditingController();
  String _query = '';
  OrderStatus? _selectedStatus;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<Order> get _filteredOrders {
    final q = _query.trim().toLowerCase();
    return widget.orders.where((o) {
      if (_selectedStatus != null && o.status != _selectedStatus) {
        return false;
      }
      if (q.isEmpty) return true;

      final matchId = o.id.toLowerCase().contains(q) || (o.billNumber?.toLowerCase().contains(q) ?? false);
      final matchTable = o.tableLabel.toLowerCase().contains(q);
      final matchPhone = o.customerPhone?.contains(q) ?? false;
      final matchCustomer = o.customerName?.toLowerCase().contains(q) ?? false;

      return matchId || matchTable || matchPhone || matchCustomer;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final filtered = _filteredOrders;

    return ListView(
      padding: const EdgeInsets.all(SwadSpacing.xl),
      children: [
        _MoneyRow(summary: widget.summary),
        const SizedBox(height: SwadSpacing.md),
        _CountsRow(summary: widget.summary),
        const SizedBox(height: SwadSpacing.xxl),

        if (widget.summary.notes.isNotEmpty) ...[
          SwadSectionHeader(
            label: 'Handoff notes',
            icon: Icons.sticky_note_2_outlined,
          ),
          const SizedBox(height: SwadSpacing.md),
          ...widget.summary.notes.map((n) => _NoteCard(note: n)),
          const SizedBox(height: SwadSpacing.xxl),
        ],

        // Operational Orders Section
        SwadSectionHeader(
          label: "Today's Order History",
          icon: Icons.receipt_long_rounded,
          trailing: Text(
            '${filtered.length} of ${widget.orders.length} orders',
            style: TextStyle(
              fontSize: SwadType.micro,
              fontWeight: FontWeight.w700,
              color: c.inkSoft,
            ),
          ),
        ),
        const SizedBox(height: SwadSpacing.md),

        // Search and Filters Bar
        Container(
          padding: const EdgeInsets.all(SwadSpacing.md),
          decoration: BoxDecoration(
            color: c.paper,
            borderRadius: BorderRadius.circular(SwadRadius.lg),
            border: Border.all(color: c.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _searchController,
                      onChanged: (v) => setState(() => _query = v),
                      decoration: InputDecoration(
                        hintText: 'Search by Order ID, Table, Customer or Phone...',
                        prefixIcon: Icon(Icons.search_rounded, size: 18, color: c.inkSoft),
                        suffixIcon: _query.isNotEmpty
                            ? IconButton(
                                icon: const Icon(Icons.close_rounded, size: 16),
                                onPressed: () {
                                  _searchController.clear();
                                  setState(() => _query = '');
                                },
                              )
                            : null,
                        isDense: true,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: SwadSpacing.md),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _FilterStatusChip(
                      label: 'All Statuses',
                      count: widget.orders.length,
                      selected: _selectedStatus == null,
                      onTap: () => setState(() => _selectedStatus = null),
                    ),
                    const SizedBox(width: SwadSpacing.xs + 2),
                    for (final status in [
                      OrderStatus.pending,
                      OrderStatus.confirmed,
                      OrderStatus.preparing,
                      OrderStatus.ready,
                      OrderStatus.served,
                      OrderStatus.completed,
                      OrderStatus.cancelled,
                    ]) ...[
                      _FilterStatusChip(
                        label: status.wire.toUpperCase(),
                        count: widget.orders.where((o) => o.status == status).length,
                        selected: _selectedStatus == status,
                        onTap: () => setState(() => _selectedStatus = status),
                      ),
                      const SizedBox(width: SwadSpacing.xs + 2),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: SwadSpacing.md),

        if (widget.loadingOrders && widget.orders.isEmpty)
          const SizedBox(
            height: 200,
            child: Center(child: CircularProgressIndicator()),
          )
        else if (filtered.isEmpty)
          SwadEmptyState(
            icon: Icons.receipt_long_outlined,
            title: _query.isEmpty ? 'No orders match status filter' : 'No orders matching "$_query"',
            message: 'Try clearing the search query or status filter.',
            compact: true,
            action: OutlinedButton(
              onPressed: () {
                _searchController.clear();
                setState(() {
                  _query = '';
                  _selectedStatus = null;
                });
              },
              child: const Text('Reset filters'),
            ),
          )
        else
          _OrderHistoryTable(
            orders: filtered,
            onSelectOrder: (order) => _showOrderDetailDialog(context, ref, order),
          ),
      ],
    );
  }

  void _showOrderDetailDialog(BuildContext context, WidgetRef ref, Order order) {
    showDialog<void>(
      context: context,
      builder: (dialogCtx) => _OrderDetailDialog(
        order: order,
        onRefresh: () {
          ref.invalidate(_todayOrdersListProvider);
          ref.invalidate(_shiftSummaryProvider);
          ref.invalidate(activeOrdersProvider);
        },
      ),
    );
  }
}

class _FilterStatusChip extends StatelessWidget {
  const _FilterStatusChip({
    required this.label,
    required this.count,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final int count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(SwadRadius.pill),
      child: AnimatedContainer(
        duration: context.motion(SwadMotion.fast),
        padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md, vertical: 6),
        decoration: BoxDecoration(
          color: selected ? c.saffron : c.paper,
          borderRadius: BorderRadius.circular(SwadRadius.pill),
          border: Border.all(color: selected ? c.saffron : c.border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                color: selected ? Colors.white : c.ink,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                fontSize: SwadType.caption,
              ),
            ),
            const SizedBox(width: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
              decoration: BoxDecoration(
                color: selected ? Colors.white.withValues(alpha: 0.25) : c.paperDark,
                borderRadius: BorderRadius.circular(SwadRadius.pill),
              ),
              child: Text(
                '$count',
                style: TextStyle(
                  color: selected ? Colors.white : c.inkSoft,
                  fontSize: SwadType.micro,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The two money figures, given the most visual weight on the screen.
class _MoneyRow extends StatelessWidget {
  const _MoneyRow({required this.summary});
  final ShiftSummary summary;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            flex: 2,
            child: SwadStatCard(
              label: 'Revenue today',
              value: 'Rs ${Money.format(summary.todayRevenue)}',
              icon: Icons.payments_outlined,
              emphasise: true,
              footnote: '${summary.todayOrders} '
                  '${summary.todayOrders == 1 ? 'order' : 'orders'}',
            ),
          ),
          const SizedBox(width: SwadDensity.gridGap),
          Expanded(
            child: SwadStatCard(
              label: 'Average ticket',
              value: 'Rs ${Money.format(summary.averageTicket)}',
              icon: Icons.bar_chart_outlined,
            ),
          ),
        ],
      ),
    );
  }
}

/// The order counts.
class _CountsRow extends StatelessWidget {
  const _CountsRow({required this.summary});
  final ShiftSummary summary;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: SwadStatCard(
              label: 'Completed',
              value: '${summary.completedOrders}',
              icon: Icons.check_circle_outline_rounded,
              tone: StatusTone.success,
            ),
          ),
          const SizedBox(width: SwadDensity.gridGap),
          Expanded(
            child: SwadStatCard(
              label: 'Pending',
              value: '${summary.pendingOrders}',
              icon: Icons.pending_outlined,
              tone: summary.pendingOrders > 0 ? StatusTone.warning : null,
            ),
          ),
          const SizedBox(width: SwadDensity.gridGap),
          Expanded(
            child: SwadStatCard(
              label: 'Preparing',
              value: '${summary.preparingOrders}',
              icon: Icons.outdoor_grill_outlined,
              tone: summary.preparingOrders > 0 ? StatusTone.warning : null,
            ),
          ),
          const SizedBox(width: SwadDensity.gridGap),
          Expanded(
            child: SwadStatCard(
              label: 'Orders',
              value: '${summary.todayOrders}',
              icon: Icons.receipt_long_outlined,
            ),
          ),
        ],
      ),
    );
  }
}

String _formatTime(DateTime dt) {
  final local = dt.toLocal();
  final h = local.hour.toString().padLeft(2, '0');
  final m = local.minute.toString().padLeft(2, '0');
  return '$h:$m';
}

class _NoteCard extends StatelessWidget {
  const _NoteCard({required this.note});
  final HandoffNote note;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Padding(
      padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
      child: SwadCard(
        tone: StatusTone.warning,
        padding: const EdgeInsets.all(SwadDensity.cardPaddingTight),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.sticky_note_2_outlined, size: 16, color: c.turmeric),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(note.note,
                      style: TextStyle(
                          fontSize: SwadType.bodySmall,
                          color: c.ink,
                          height: 1.45)),
                  if (note.actorName != null)
                    Text('${note.actorName} · ${_formatTime(note.createdAt)}',
                        style: TextStyle(
                            fontSize: SwadType.overline, color: c.inkSoft)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Rich Order History Table with actionable rows.
class _OrderHistoryTable extends StatelessWidget {
  const _OrderHistoryTable({
    required this.orders,
    required this.onSelectOrder,
  });

  final List<Order> orders;
  final ValueChanged<Order> onSelectOrder;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return SwadCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          // Header row
          Container(
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.md, vertical: SwadSpacing.sm + 2),
            decoration: BoxDecoration(
              color: c.paperDark,
              borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(SwadRadius.lg - 1)),
              border: Border(bottom: BorderSide(color: c.border)),
            ),
            child: Row(
              children: [
                _th(context, 'ORDER ID', width: 110),
                _th(context, 'TIME', width: 64),
                _th(context, 'CONTEXT', width: 110),
                _th(context, 'CUSTOMER', width: 140),
                _th(context, 'ITEMS SUMMARY', flex: 3),
                _th(context, 'AMOUNT', width: 104, right: true),
                _th(context, 'PAYMENT', width: 84, right: true),
                _th(context, 'STATUS', width: 104, right: true),
                _th(context, 'ACTION', width: 70, right: true),
              ],
            ),
          ),
          for (final (i, order) in orders.indexed)
            _OrderHistoryRow(
              order: order,
              last: i == orders.length - 1,
              onTap: () => onSelectOrder(order),
            ),
        ],
      ),
    );
  }

  Widget _th(BuildContext context, String label,
      {int? flex, double? width, bool right = false}) {
    final text = Text(
      label,
      textAlign: right ? TextAlign.right : TextAlign.left,
      style: TextStyle(
        fontSize: SwadType.micro,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.8,
        color: context.swad.inkSoft,
      ),
    );
    if (width != null) return SizedBox(width: width, child: text);
    return Expanded(flex: flex ?? 1, child: text);
  }
}

class _OrderHistoryRow extends StatefulWidget {
  const _OrderHistoryRow({
    required this.order,
    required this.last,
    required this.onTap,
  });

  final Order order;
  final bool last;
  final VoidCallback onTap;

  @override
  State<_OrderHistoryRow> createState() => _OrderHistoryRowState();
}

class _OrderHistoryRowState extends State<_OrderHistoryRow> {
  var _hovered = false;

  String get _itemsSummary {
    if (widget.order.items.isEmpty) return 'No items';
    return widget.order.items.map((i) => '${i.quantity}x ${i.displayName}').join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final order = widget.order;

    final statusTone = switch (order.status) {
      OrderStatus.completed => StatusTone.success,
      OrderStatus.ready || OrderStatus.served => StatusTone.success,
      OrderStatus.preparing => StatusTone.warning,
      OrderStatus.pending || OrderStatus.confirmed => StatusTone.info,
      OrderStatus.cancelled => StatusTone.danger,
      _ => StatusTone.neutral,
    };
    final resolvedStatus = c.toneOf(statusTone);

    final isPaid = order.paymentStatus == PaymentStatus.paid;
    final paymentTone = isPaid ? StatusTone.success : StatusTone.warning;
    final resolvedPayment = c.toneOf(paymentTone);

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: GestureDetector(
        onTap: widget.onTap,
        child: AnimatedContainer(
          duration: context.motion(SwadMotion.fast),
          height: 48,
          padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
          decoration: BoxDecoration(
            color: _hovered ? c.saffronLight.withValues(alpha: 0.45) : c.paper,
            border: widget.last
                ? null
                : Border(bottom: BorderSide(color: c.border)),
          ),
          child: Row(
            children: [
              // Order ID
              SizedBox(
                width: 110,
                child: Text(
                  order.billNumber != null && order.billNumber!.isNotEmpty
                      ? order.billNumber!
                      : '#${order.id.substring(0, 8).toUpperCase()}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: SwadType.caption,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'monospace',
                    color: c.ink,
                  ),
                ),
              ),
              // Time
              SizedBox(
                width: 64,
                child: Text(
                  _formatTime(order.createdAt),
                  style: TextStyle(
                    fontSize: SwadType.caption,
                    color: c.inkSoft,
                    fontFeatures: SwadType.tabular,
                  ),
                ),
              ),
              // Table / Context
              SizedBox(
                width: 110,
                child: Text(
                  order.tableLabel,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: SwadType.caption,
                    fontWeight: FontWeight.w600,
                    color: c.ink,
                  ),
                ),
              ),
              // Customer
              SizedBox(
                width: 140,
                child: Text(
                  order.customerName ?? order.customerPhone ?? 'Walk-in',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: SwadType.caption,
                    color: (order.customerName != null || order.customerPhone != null) ? c.saffronDark : c.inkSoft,
                    fontWeight: (order.customerName != null || order.customerPhone != null) ? FontWeight.w600 : FontWeight.w400,
                  ),
                ),
              ),
              // Items Summary
              Expanded(
                flex: 3,
                child: Text(
                  _itemsSummary,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: SwadType.caption,
                    color: c.inkSoft,
                  ),
                ),
              ),
              // Amount
              SizedBox(
                width: 104,
                child: Text(
                  Money.format(order.grandTotal),
                  textAlign: TextAlign.right,
                  style: SwadType.money(
                    size: SwadType.bodySmall,
                    color: c.ink,
                    weight: FontWeight.w700,
                  ),
                ),
              ),
              // Payment Status
              SizedBox(
                width: 84,
                child: Align(
                  alignment: Alignment.centerRight,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: resolvedPayment.bg,
                      borderRadius: BorderRadius.circular(SwadRadius.pill),
                    ),
                    child: Text(
                      order.paymentStatus.wire.toUpperCase(),
                      style: TextStyle(
                        fontSize: SwadType.micro,
                        fontWeight: FontWeight.w800,
                        color: resolvedPayment.fg,
                        letterSpacing: 0.3,
                      ),
                    ),
                  ),
                ),
              ),
              // Order Status
              SizedBox(
                width: 104,
                child: Align(
                  alignment: Alignment.centerRight,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: resolvedStatus.bg,
                      borderRadius: BorderRadius.circular(SwadRadius.pill),
                      border: Border.all(color: resolvedStatus.border.withValues(alpha: 0.3)),
                    ),
                    child: Text(
                      order.status.wire.toUpperCase(),
                      style: TextStyle(
                        fontSize: SwadType.micro,
                        fontWeight: FontWeight.w800,
                        color: resolvedStatus.fg,
                        letterSpacing: 0.3,
                      ),
                    ),
                  ),
                ),
              ),
              // Action
              SizedBox(
                width: 70,
                child: Align(
                  alignment: Alignment.centerRight,
                  child: Icon(Icons.chevron_right_rounded, size: 18, color: c.inkSoft),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Operational Order Details Dialog.
class _OrderDetailDialog extends ConsumerStatefulWidget {
  const _OrderDetailDialog({
    required this.order,
    required this.onRefresh,
  });

  final Order order;
  final VoidCallback onRefresh;

  @override
  ConsumerState<_OrderDetailDialog> createState() => _OrderDetailDialogState();
}

class _OrderDetailDialogState extends ConsumerState<_OrderDetailDialog> {
  late Order _currentOrder;
  var _updating = false;
  var _printing = false;

  @override
  void initState() {
    super.initState();
    _currentOrder = widget.order;
  }

  Future<void> _updateStatus(OrderStatus nextStatus) async {
    setState(() => _updating = true);
    try {
      final updated = await ref.read(orderServiceProvider).updateStatus(_currentOrder.id, nextStatus);
      if (!mounted) return;
      setState(() {
        _currentOrder = updated;
        _updating = false;
      });
      widget.onRefresh();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Order status updated to ${nextStatus.wire.toUpperCase()}')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _updating = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Failed to update status: $e'), backgroundColor: context.swad.crimson),
      );
    }
  }

  Future<void> _reprintReceipt() async {
    setState(() => _printing = true);
    try {
      final printer = ref.read(receiptPrinterProvider);
      final payload = await ref.read(orderServiceProvider).printPayload(_currentOrder.id);
      final res = await printer.printInvoice(
        ReceiptDocument.fromJson(payload),
        openDrawer: false,
      );
      if (!mounted) return;
      setState(() => _printing = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.ok ? 'Receipt printed successfully ✓' : (res.message ?? 'Print error')),
          backgroundColor: res.ok ? null : context.swad.crimson,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _printing = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Print failed: $e'), backgroundColor: context.swad.crimson),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final order = _currentOrder;

    final statusTone = switch (order.status) {
      OrderStatus.completed => StatusTone.success,
      OrderStatus.ready || OrderStatus.served => StatusTone.success,
      OrderStatus.preparing => StatusTone.warning,
      OrderStatus.pending || OrderStatus.confirmed => StatusTone.info,
      OrderStatus.cancelled => StatusTone.danger,
      _ => StatusTone.neutral,
    };

    return Dialog(
      backgroundColor: c.paper,
      child: Container(
        width: 680,
        padding: const EdgeInsets.all(SwadSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Dialog Header
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            order.billNumber != null && order.billNumber!.isNotEmpty
                                ? 'Bill ${order.billNumber}'
                                : 'Order #${order.id.substring(0, 8).toUpperCase()}',
                            style: TextStyle(
                              fontFamily: SwadType.display,
                              package: SwadType.package,
                              fontFamilyFallback: SwadType.fallback,
                              fontSize: SwadType.title + 2,
                              fontWeight: FontWeight.w700,
                              color: c.ink,
                            ),
                          ),
                          const SizedBox(width: SwadSpacing.sm),
                          StatusPill(
                            label: order.status.wire.toUpperCase(),
                            tone: statusTone,
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Created at ${_formatTime(order.createdAt)} · ${order.tableLabel}'
                        '${order.customerName != null ? ' · Customer: ${order.customerName}' : ''}',
                        style: TextStyle(fontSize: SwadType.caption, color: c.inkSoft),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 20),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const Divider(height: SwadSpacing.xl),

            // Order items list
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 260),
              child: SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.sm, vertical: SwadSpacing.xs + 2),
                      decoration: BoxDecoration(
                        color: c.paperDark,
                        borderRadius: BorderRadius.circular(SwadRadius.sm),
                      ),
                      child: Row(
                        children: [
                          Expanded(flex: 3, child: Text('ITEM', style: TextStyle(fontSize: SwadType.micro, fontWeight: FontWeight.w700, color: c.inkSoft))),
                          SizedBox(width: 50, child: Text('QTY', textAlign: TextAlign.center, style: TextStyle(fontSize: SwadType.micro, fontWeight: FontWeight.w700, color: c.inkSoft))),
                          SizedBox(width: 80, child: Text('UNIT', textAlign: TextAlign.right, style: TextStyle(fontSize: SwadType.micro, fontWeight: FontWeight.w700, color: c.inkSoft))),
                          SizedBox(width: 90, child: Text('TOTAL', textAlign: TextAlign.right, style: TextStyle(fontSize: SwadType.micro, fontWeight: FontWeight.w700, color: c.inkSoft))),
                        ],
                      ),
                    ),
                    const SizedBox(height: SwadSpacing.xs),
                    for (final item in order.items)
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.sm, vertical: SwadSpacing.xs),
                        child: Row(
                          children: [
                            Expanded(
                              flex: 3,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(item.displayName, style: TextStyle(fontSize: SwadType.bodySmall, fontWeight: FontWeight.w600, color: c.ink)),
                                  if (item.specialInstructions?.isNotEmpty ?? false)
                                    Text(item.specialInstructions!, style: TextStyle(fontSize: SwadType.micro, color: c.turmeric)),
                                ],
                              ),
                            ),
                            SizedBox(
                              width: 50,
                              child: Text('${item.quantity}', textAlign: TextAlign.center, style: TextStyle(fontSize: SwadType.bodySmall, color: c.ink)),
                            ),
                            SizedBox(
                              width: 80,
                              child: Text(Money.format(item.unitPrice), textAlign: TextAlign.right, style: TextStyle(fontSize: SwadType.bodySmall, color: c.inkSoft)),
                            ),
                            SizedBox(
                              width: 90,
                              child: Text(Money.format(item.subtotal), textAlign: TextAlign.right, style: SwadType.money(size: SwadType.bodySmall, color: c.ink)),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),

            const Divider(height: SwadSpacing.xl),

            // Financial Summary Row
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Payment Status: ${order.paymentStatus.wire.toUpperCase()}', style: TextStyle(fontSize: SwadType.caption, fontWeight: FontWeight.w700, color: c.ink)),
                    if (order.customerPhone != null)
                      Text('Customer Phone: ${order.customerPhone}', style: TextStyle(fontSize: SwadType.caption, color: c.inkSoft)),
                  ],
                ),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text('Grand Total: ', style: TextStyle(fontSize: SwadType.subtitle, fontWeight: FontWeight.w700, color: c.ink)),
                    Text(
                      'Rs ${Money.format(order.grandTotal)}',
                      style: SwadType.money(size: SwadType.moneyLarge, color: c.saffronDark, weight: FontWeight.w800),
                    ),
                  ],
                ),
              ],
            ),

            const SizedBox(height: SwadSpacing.xl),

            // Operational Action Buttons (Update Status + Reprint)
            Row(
              children: [
                OutlinedButton.icon(
                  onPressed: _printing ? null : _reprintReceipt,
                  icon: _printing
                      ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.print_rounded, size: 16),
                  label: const Text('Reprint Receipt'),
                ),
                const Spacer(),

                // Status advancement buttons
                if (order.status == OrderStatus.pending || order.status == OrderStatus.confirmed)
                  FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: c.turmeric),
                    onPressed: _updating ? null : () => _updateStatus(OrderStatus.preparing),
                    icon: const Icon(Icons.outdoor_grill_rounded, size: 16),
                    label: const Text('Mark Preparing'),
                  )
                else if (order.status == OrderStatus.preparing)
                  FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: c.forest),
                    onPressed: _updating ? null : () => _updateStatus(OrderStatus.ready),
                    icon: const Icon(Icons.check_circle_rounded, size: 16),
                    label: const Text('Mark Ready'),
                  )
                else if (order.status == OrderStatus.ready)
                  FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: c.forest),
                    onPressed: _updating ? null : () => _updateStatus(OrderStatus.served),
                    icon: const Icon(Icons.room_service_rounded, size: 16),
                    label: const Text('Mark Served'),
                  )
                else if (order.status == OrderStatus.served)
                  FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: c.saffron),
                    onPressed: _updating ? null : () => _updateStatus(OrderStatus.completed),
                    icon: const Icon(Icons.done_all_rounded, size: 16),
                    label: const Text('Mark Completed'),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
