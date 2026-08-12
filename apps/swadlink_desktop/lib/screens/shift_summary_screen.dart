import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

// ── Provider ────────────────────────────────────────────────────────────────

/// Today's shift snapshot. Auto-refreshes every 60 s while the screen is open.
final _shiftSummaryProvider =
    FutureProvider.autoDispose<ShiftSummary>((ref) async {
  // Keep the data fresh without manual refresh. The cashier's view of the
  // day's totals drifts by at most one minute rather than stuck at the
  // value from login.
  final link = ref.keepAlive();
  Future.delayed(const Duration(minutes: 1), link.close);

  try {
    return await ref.watch(staffServiceProvider).shiftSummary();
  } catch (_) {
    // Offline: return zeros rather than a red error screen. The cashier
    // still needs the POS working; this panel is informational only.
    return ShiftSummary.empty;
  }
});

// ── Screen ───────────────────────────────────────────────────────────────────

/// Read-only today-at-a-glance view for the billing station.
///
/// Shows the same data the web `/staff/dashboard` page shows, fetched from the
/// same endpoint, subject to the same server-side permission guard
/// (`requireStaff`). No admin CRUD, no role escalation.
///
/// No Scaffold or AppBar: the shell supplies both, and the old ones drew a
/// second title bar under the shell's status strip.
class ShiftSummaryScreen extends ConsumerWidget {
  const ShiftSummaryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final summaryAsync = ref.watch(_shiftSummaryProvider);
    final isOnline = ref.watch(connectivityStateProvider);

    return Material(
      color: c.paperDark,
      child: Column(
        children: [
          _Header(
            isOnline: isOnline,
            onRefresh: () => ref.invalidate(_shiftSummaryProvider),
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
                  onPressed: () => ref.invalidate(_shiftSummaryProvider),
                  child: const Text('Retry'),
                ),
              ),
              data: (s) => _Body(summary: s, isOnline: isOnline),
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
                  'Today',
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
                  // Says what this screen is not, because a cashier looking for
                  // yesterday's numbers should be sent to the web admin panel
                  // rather than hunting for a date picker that is not here.
                  'This shift only. Refreshes itself every minute.',
                  style:
                      TextStyle(fontSize: SwadType.bodySmall, color: c.inkSoft),
                ),
              ],
            ),
          ),
          if (!isOnline) ...[
            // The figures are a mirror of the server's, so offline they are
            // whatever they were at the last sync — worth saying plainly.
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

class _Body extends StatelessWidget {
  const _Body({required this.summary, required this.isOnline});

  final ShiftSummary summary;
  final bool isOnline;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(SwadSpacing.xl),
      children: [
        _MoneyRow(summary: summary),
        const SizedBox(height: SwadSpacing.md),
        _CountsRow(summary: summary),
        const SizedBox(height: SwadSpacing.xxl),

        if (summary.notes.isNotEmpty) ...[
          SwadSectionHeader(
            label: 'Handoff notes',
            icon: Icons.sticky_note_2_outlined,
          ),
          const SizedBox(height: SwadSpacing.md),
          ...summary.notes.map((n) => _NoteCard(note: n)),
          const SizedBox(height: SwadSpacing.xxl),
        ],

        SwadSectionHeader(
          label: 'Recent bills',
          icon: Icons.receipt_long_outlined,
          trailing: Text(
            '${summary.latestOrders.length} shown',
            style: TextStyle(
              fontSize: SwadType.micro,
              color: context.swad.inkSoft,
            ),
          ),
        ),
        const SizedBox(height: SwadSpacing.md),
        if (summary.latestOrders.isEmpty)
          const SwadEmptyState(
            icon: Icons.receipt_long_outlined,
            title: 'No bills yet today',
            message: 'Settled bills appear here as the shift goes on.',
            compact: true,
          )
        else
          _BillTable(orders: summary.latestOrders),
      ],
    );
  }
}

/// The two money figures, given the most visual weight on the screen.
///
/// Revenue is what a cashier and an owner both open this screen for, so it is
/// the largest number here and the only one tinted with the brand colour.
class _MoneyRow extends StatelessWidget {
  const _MoneyRow({required this.summary});
  final ShiftSummary summary;

  @override
  Widget build(BuildContext context) {
    return Row(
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
    );
  }
}

/// The order counts. Warning-toned only when there is genuinely something
/// outstanding, so a coloured tile always means "look at this".
class _CountsRow extends StatelessWidget {
  const _CountsRow({required this.summary});
  final ShiftSummary summary;

  @override
  Widget build(BuildContext context) {
    return Row(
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

/// Recent bills as a real table with a header row.
///
/// A column of identical cards is harder to scan than a table when every row has
/// the same five fields — and a cashier reconciling a till is scanning down the
/// amount column, not reading rows.
class _BillTable extends StatelessWidget {
  const _BillTable({required this.orders});

  final List<ShiftOrderRow> orders;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return SwadCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          // Header row.
          Container(
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.md, vertical: SwadSpacing.sm),
            decoration: BoxDecoration(
              color: c.paperDark,
              borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(SwadRadius.lg - 1)),
              border: Border(bottom: BorderSide(color: c.border)),
            ),
            child: Row(
              children: [
                _th(context, 'BILL', flex: 3),
                _th(context, 'TIME', width: 56),
                _th(context, 'ITEMS', width: 64, right: true),
                _th(context, 'AMOUNT', width: 104, right: true),
                _th(context, 'STATUS', width: 92, right: true),
              ],
            ),
          ),
          for (final (i, order) in orders.indexed)
            _BillRow(order: order, last: i == orders.length - 1),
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

class _BillRow extends StatefulWidget {
  const _BillRow({required this.order, required this.last});

  final ShiftOrderRow order;
  final bool last;

  @override
  State<_BillRow> createState() => _BillRowState();
}

class _BillRowState extends State<_BillRow> {
  var _hovered = false;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final order = widget.order;

    final isPaid = order.isPaid;
    final tone = isPaid
        ? StatusTone.success
        : (order.status == OrderStatus.cancelled
            ? StatusTone.danger
            : StatusTone.warning);
    final resolved = c.toneOf(tone);
    final statusLabel = isPaid
        ? 'PAID'
        : (order.status == OrderStatus.cancelled
            ? 'CANCELLED'
            : order.paymentStatus.wire.toUpperCase());

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: AnimatedContainer(
        duration: context.motion(SwadMotion.fast),
        height: SwadDensity.rowHeightCompact,
        padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
        decoration: BoxDecoration(
          // Row highlighting on hover — the standard affordance for scanning a
          // dense table with a cursor.
          color: _hovered ? c.saffronLight.withValues(alpha: 0.45) : c.paper,
          border: widget.last
              ? null
              : Border(bottom: BorderSide(color: c.border)),
        ),
        child: Row(
          children: [
            Expanded(
              flex: 3,
              child: Text(
                order.id.length > 8
                    ? '#${order.id.substring(0, 8).toUpperCase()}'
                    : '#${order.id.toUpperCase()}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: SwadType.caption,
                  fontFamily: 'monospace',
                  color: c.inkSoft,
                ),
              ),
            ),
            SizedBox(
              width: 56,
              child: Text(
                _formatTime(order.createdAt),
                style: TextStyle(
                  fontSize: SwadType.caption,
                  color: c.inkSoft,
                  fontFeatures: SwadType.tabular,
                ),
              ),
            ),
            SizedBox(
              width: 64,
              child: Text(
                '${order.itemCount}',
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: SwadType.caption,
                  color: c.inkSoft,
                  fontFeatures: SwadType.tabular,
                ),
              ),
            ),
            SizedBox(
              width: 104,
              child: Text(
                Money.format(order.grandTotal),
                textAlign: TextAlign.right,
                style: SwadType.money(
                  size: SwadType.bodySmall,
                  color: c.ink,
                ),
              ),
            ),
            SizedBox(
              width: 92,
              child: Align(
                alignment: Alignment.centerRight,
                child: Text(
                  statusLabel,
                  style: TextStyle(
                    fontSize: SwadType.micro,
                    fontWeight: FontWeight.w800,
                    color: resolved.fg,
                    letterSpacing: 0.4,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
