import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Providers ─────────────────────────────────────────────────────────────────

final _summaryProvider = FutureProvider.autoDispose<AdminSummary>((ref) =>
    ref.watch(reportServiceProvider).platformSummary());

final _trendProvider =
    FutureProvider.autoDispose<List<DailyTrendPoint>>((ref) =>
        ref.watch(reportServiceProvider).dailyTrend(days: 14));

final _hourlyProvider =
    FutureProvider.autoDispose<List<HourlyCount>>((ref) =>
        ref.watch(reportServiceProvider).hourlyHeatmap());

final _staffReportProvider =
    FutureProvider.autoDispose<List<StaffReportRow>>((ref) =>
        ref.watch(reportServiceProvider).staffReport());

final _itemReportProvider =
    FutureProvider.autoDispose<List<ItemReportRow>>((ref) =>
        ref.watch(reportServiceProvider).itemReport());

final _paymentReportProvider =
    FutureProvider.autoDispose<List<PaymentReportRow>>((ref) =>
        ref.watch(reportServiceProvider).paymentReport());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminDashboardPage extends ConsumerWidget {
  const AdminDashboardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final summary = ref.watch(_summaryProvider);
    final trend = ref.watch(_trendProvider);
    final hourly = ref.watch(_hourlyProvider);
    final staffRpt = ref.watch(_staffReportProvider);
    final itemRpt = ref.watch(_itemReportProvider);
    final payRpt = ref.watch(_paymentReportProvider);

    return AdminPageScaffold(
      title: 'Dashboard',
      subtitle: 'Real-time overview of your café operations',
      maxWidth: 1200,
      onRefresh: () async {
        ref.invalidate(_summaryProvider);
        ref.invalidate(_trendProvider);
        ref.invalidate(_hourlyProvider);
        ref.invalidate(_staffReportProvider);
        ref.invalidate(_itemReportProvider);
        ref.invalidate(_paymentReportProvider);
      },
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // KPI strip
          summary.when(
            data: (s) => _KpiStrip(summary: s),
            loading: () => const _KpiStripShimmer(),
            error: (e, _) => AdminFormError('Could not load summary: $e'),
          ),
          const SizedBox(height: SwadSpacing.xl),
          // Revenue trend + hourly
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                flex: 3,
                child: AdminSection(
                  title: 'Revenue Trend',
                  subtitle: 'Last 14 days',
                  child: SizedBox(
                    height: 200,
                    child: AdminAsync<List<DailyTrendPoint>>(
                      value: trend,
                      onRetry: () => ref.invalidate(_trendProvider),
                      emptyTitle: 'No trend data yet',
                      data: (pts) => _TrendChart(points: pts),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: SwadSpacing.lg),
              Expanded(
                flex: 2,
                child: AdminSection(
                  title: 'Hourly Orders',
                  subtitle: 'Busiest hours today',
                  child: SizedBox(
                    height: 200,
                    child: AdminAsync<List<HourlyCount>>(
                      value: hourly,
                      onRetry: () => ref.invalidate(_hourlyProvider),
                      emptyTitle: 'No hourly data',
                      data: (pts) => _HourlyChart(points: pts),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: SwadSpacing.xl),
          // Bottom row: top items + payments + staff
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: AdminSection(
                  title: 'Top Items',
                  subtitle: 'By revenue',
                  child: AdminAsync<List<ItemReportRow>>(
                    value: itemRpt,
                    onRetry: () => ref.invalidate(_itemReportProvider),
                    emptyTitle: 'No sales yet',
                    data: (rows) => _TopItemsList(rows: rows.take(8).toList()),
                  ),
                ),
              ),
              const SizedBox(width: SwadSpacing.lg),
              Expanded(
                child: Column(
                  children: [
                    AdminSection(
                      title: 'Payment Methods',
                      child: AdminAsync<List<PaymentReportRow>>(
                        value: payRpt,
                        onRetry: () => ref.invalidate(_paymentReportProvider),
                        emptyTitle: 'No payments',
                        data: (rows) => _PaymentList(rows: rows),
                      ),
                    ),
                    const SizedBox(height: SwadSpacing.lg),
                    AdminSection(
                      title: 'Staff Performance',
                      child: AdminAsync<List<StaffReportRow>>(
                        value: staffRpt,
                        onRetry: () => ref.invalidate(_staffReportProvider),
                        emptyTitle: 'No staff data',
                        data: (rows) =>
                            _StaffList(rows: rows.take(5).toList()),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }
}

// ── KPI Strip ─────────────────────────────────────────────────────────────────

class _KpiStrip extends StatelessWidget {
  const _KpiStrip({required this.summary});
  final AdminSummary summary;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Row(children: [
      Expanded(
          child: StatCard(
        label: 'Total Revenue',
        value: fmtMoney(summary.totalRevenue),
        icon: Icons.attach_money,
        accent: c.saffron,
      )),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
        label: 'Total Orders',
        value: '${summary.totalOrders}',
        icon: Icons.receipt_long_outlined,
        accent: c.forest,
      )),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
        label: 'Avg Order Value',
        value: fmtMoney(summary.avgOrderValue),
        icon: Icons.trending_up,
        accent: c.turmeric,
      )),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
        label: 'Customers',
        value: '${summary.customers}',
        icon: Icons.groups_outlined,
        accent: c.forest,
      )),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
        label: 'Reviews',
        value: '${summary.reviews}',
        icon: Icons.star_outline,
        accent: c.turmeric,
      )),
    ]);
  }
}

class _KpiStripShimmer extends StatelessWidget {
  const _KpiStripShimmer();

  @override
  Widget build(BuildContext context) {
    return Row(
      children: List.generate(
          5,
          (i) => Expanded(
                child: Padding(
                  padding: EdgeInsets.only(
                      left: i == 0 ? 0 : SwadSpacing.md),
                  child: _ShimmerBox(height: 90),
                ),
              )),
    );
  }
}

class _ShimmerBox extends StatelessWidget {
  const _ShimmerBox({required this.height});
  final double height;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Container(
      height: height,
      decoration: BoxDecoration(
        color: c.paperDark,
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        border: Border.all(color: c.border),
      ),
    );
  }
}

// ── Trend Chart ───────────────────────────────────────────────────────────────

class _TrendChart extends StatelessWidget {
  const _TrendChart({required this.points});
  final List<DailyTrendPoint> points;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    if (points.isEmpty) {
      return Center(
          child: Text('No data', style: TextStyle(color: c.inkSoft)));
    }

    final maxRev =
        points.map((p) => p.revenue).fold(Decimal.zero, (a, b) => a > b ? a : b);
    if (maxRev == Decimal.zero) {
      return Center(
          child: Text('No revenue yet', style: TextStyle(color: c.inkSoft)));
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(0, SwadSpacing.md, 0, 0),
      child: LayoutBuilder(builder: (ctx, constraints) {
        return Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: points.map((pt) {
            final h = (pt.revenue.toDouble() / maxRev.toDouble() * 160);
            return Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 2),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Tooltip(
                      message:
                          '${pt.day}\n${pt.orders} orders\n${fmtMoney(pt.revenue)}',
                      child: Container(
                        height: h.clamp(4, 160),
                        decoration: BoxDecoration(
                          color: c.saffron,
                          borderRadius: BorderRadius.vertical(
                              top: Radius.circular(SwadRadius.sm)),
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      pt.day.length >= 5 ? pt.day.substring(5) : pt.day,
                      style: TextStyle(fontSize: 9, color: c.inkSoft),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            );
          }).toList(),
        );
      }),
    );
  }
}

// ── Hourly Chart ──────────────────────────────────────────────────────────────

class _HourlyChart extends StatelessWidget {
  const _HourlyChart({required this.points});
  final List<HourlyCount> points;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    if (points.isEmpty) {
      return Center(
          child: Text('No data', style: TextStyle(color: c.inkSoft)));
    }

    final maxOrders =
        points.map((p) => p.orders).fold(0, (a, b) => a > b ? a : b);
    if (maxOrders == 0) {
      return Center(
          child: Text('No orders today', style: TextStyle(color: c.inkSoft)));
    }

    // Show every 3 hours
    final display = [0, 3, 6, 9, 12, 15, 18, 21].map((h) {
      final row =
          points.where((p) => p.hour == h).firstOrNull ?? HourlyCount(hour: h, orders: 0);
      return row;
    }).toList();

    return Padding(
      padding: const EdgeInsets.fromLTRB(0, SwadSpacing.md, 0, 0),
      child: LayoutBuilder(builder: (ctx, constraints) {
        return Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: display.map((pt) {
            final h = (pt.orders / maxOrders * 160).clamp(4.0, 160.0);
            final label = '${pt.hour.toString().padLeft(2, '0')}h';
            return Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 3),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Tooltip(
                      message: '${label}: ${pt.orders} orders',
                      child: Container(
                        height: h,
                        decoration: BoxDecoration(
                          color: c.forest,
                          borderRadius: BorderRadius.vertical(
                              top: Radius.circular(SwadRadius.sm)),
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(label,
                        style: TextStyle(fontSize: 9, color: c.inkSoft)),
                  ],
                ),
              ),
            );
          }).toList(),
        );
      }),
    );
  }
}

// ── Top Items ─────────────────────────────────────────────────────────────────

class _TopItemsList extends StatelessWidget {
  const _TopItemsList({required this.rows});
  final List<ItemReportRow> rows;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final maxQty = rows.map((r) => r.quantity).fold(0, (a, b) => a > b ? a : b);

    return Column(
      children: rows.asMap().entries.map((e) {
        final i = e.key;
        final row = e.value;
        final pct = maxQty > 0 ? row.quantity / maxQty : 0.0;
        return Padding(
          padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Container(
                  width: 20,
                  height: 20,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: i < 3 ? c.saffronLight : c.paperDark,
                    borderRadius: BorderRadius.circular(SwadRadius.sm),
                  ),
                  child: Text('${i + 1}',
                      style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: i < 3 ? c.saffronDark : c.inkSoft)),
                ),
                const SizedBox(width: SwadSpacing.sm),
                Expanded(
                  child: Text(row.nameEn,
                      style: const TextStyle(
                          fontSize: 13, fontWeight: FontWeight.w500),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis),
                ),
                Text('×${row.quantity}',
                    style: TextStyle(fontSize: 12, color: c.inkSoft)),
                const SizedBox(width: SwadSpacing.sm),
                Text(fmtMoney(row.total),
                    style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: c.saffronDark)),
              ]),
              const SizedBox(height: 4),
              ClipRRect(
                borderRadius: BorderRadius.circular(SwadRadius.pill),
                child: LinearProgressIndicator(
                  value: pct,
                  backgroundColor: c.border,
                  color: i < 3 ? c.saffron : c.inkSoft,
                  minHeight: 3,
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }
}

// ── Payment List ──────────────────────────────────────────────────────────────

class _PaymentList extends StatelessWidget {
  const _PaymentList({required this.rows});
  final List<PaymentReportRow> rows;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Column(
      children: rows.map((r) {
        final method = r.paymentMethod ?? 'Unknown';
        final icon = switch (method.toLowerCase()) {
          'cash' => Icons.payments_outlined,
          'card' || 'debit' || 'credit' => Icons.credit_card_outlined,
          'esewa' || 'khalti' || 'imepay' => Icons.phone_android_outlined,
          _ => Icons.account_balance_wallet_outlined,
        };
        return Padding(
          padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
          child: Row(children: [
            Icon(icon, size: 16, color: c.saffron),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
                child: Text(method,
                    style: const TextStyle(fontSize: 13))),
            Text('${r.orders}x',
                style: TextStyle(fontSize: 12, color: c.inkSoft)),
            const SizedBox(width: SwadSpacing.sm),
            Text(fmtMoney(r.total),
                style: const TextStyle(
                    fontSize: 13, fontWeight: FontWeight.bold)),
          ]),
        );
      }).toList(),
    );
  }
}

// ── Staff List ────────────────────────────────────────────────────────────────

class _StaffList extends StatelessWidget {
  const _StaffList({required this.rows});
  final List<StaffReportRow> rows;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Column(
      children: rows.map((r) {
        return Padding(
          padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
          child: Row(children: [
            CircleAvatar(
              radius: 14,
              backgroundColor: c.saffronLight,
              child: Text(
                (r.name ?? '?').isNotEmpty ? (r.name!)[0].toUpperCase() : '?',
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: c.saffronDark),
              ),
            ),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
                child: Text(r.name ?? 'Staff',
                    style: const TextStyle(fontSize: 13),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis)),
            Text('${r.orders} orders',
                style: TextStyle(fontSize: 11, color: c.inkSoft)),
            const SizedBox(width: SwadSpacing.sm),
            Text(fmtMoney(r.total),
                style: const TextStyle(
                    fontSize: 13, fontWeight: FontWeight.bold)),
          ]),
        );
      }).toList(),
    );
  }
}
