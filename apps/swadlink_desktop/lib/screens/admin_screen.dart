import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

/// Signed-in user, needed to decide what the admin surface may show.
final currentUserProvider = FutureProvider<AuthUser?>((ref) async {
  try {
    return await ref.watch(authServiceProvider).me();
  } catch (_) {
    // Offline or an expired session. Return null rather than throwing so the
    // POS stays usable — a till must keep billing when /auth/me is unreachable.
    return null;
  }
});

final adminCapabilitiesProvider = Provider<AdminCapabilities>((ref) {
  final user = ref.watch(currentUserProvider).valueOrNull;
  // Default to the least-privileged role. Guessing upward would show controls a
  // user cannot use, and every one of them 403s server-side anyway.
  return AdminCapabilities(user?.role ?? UserRole.waiter);
});

final todaysSummaryProvider = FutureProvider<Map<String, dynamic>>((ref) {
  final now = DateTime.now();
  return ref.watch(reportServiceProvider).summary(
        from: DateTime(now.year, now.month, now.day),
        to: now,
      );
});

final topSellersProvider =
    FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final now = DateTime.now();
  return ref.watch(reportServiceProvider).topSellers(
        from: DateTime(now.year, now.month, now.day),
        to: now,
      );
});

/// The till's admin surface: today's numbers, menu availability, tables.
///
/// Desktop-only by design — a manager reconciles a shift at the till, not on a
/// waiter's phone. Read-mostly: the actions here are the ones a manager needs
/// mid-service (flip an item to sold out), not full CRUD, which stays on the web
/// app where a keyboard and a big screen make it safe.
class AdminScreen extends ConsumerWidget {
  const AdminScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final caps = ref.watch(adminCapabilitiesProvider);
    final online = ref.watch(connectivityStateProvider);

    return DefaultTabController(
      length: 3,
      child: Column(
        children: [
          const TabBar(tabs: [
            Tab(text: 'Today'),
            Tab(text: 'Menu'),
            Tab(text: 'Tables'),
          ]),
          if (!online)
            Container(
              width: double.infinity,
              color: context.swad.turmericLight,
              padding: const EdgeInsets.all(SwadSpacing.sm),
              child: Text(
                'Offline — reports need a connection. Menu and tables are '
                'showing the last synced copy.',
                style: TextStyle(fontSize: 12, color: context.swad.turmeric),
              ),
            ),
          Expanded(
            child: TabBarView(
              children: [
                _TodayTab(canViewRevenue: caps.canViewRevenue),
                const _MenuTab(),
                const _TablesTab(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _TodayTab extends ConsumerWidget {
  const _TodayTab({required this.canViewRevenue});

  /// Floor staff do not see money. Mirrors the server guard rather than
  /// replacing it.
  final bool canViewRevenue;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!canViewRevenue) {
      return Center(
        child: Text('Your role does not include revenue reporting.',
            style: TextStyle(color: context.swad.inkSoft)),
      );
    }

    final summary = ref.watch(todaysSummaryProvider);
    final top = ref.watch(topSellersProvider);

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(todaysSummaryProvider);
        ref.invalidate(topSellersProvider);
        await ref.read(todaysSummaryProvider.future);
      },
      child: ListView(
        padding: const EdgeInsets.all(SwadSpacing.xl),
        children: [
          switch (summary) {
            AsyncData(:final value) => _summaryCards(context, value),
            AsyncError(:final error) => _errorCard(context, error),
            _ => const Center(child: CircularProgressIndicator()),
          },
          const SizedBox(height: SwadSpacing.xxl),
          Text('Top sellers today',
              style: TextStyle(
                  fontWeight: FontWeight.bold, color: context.swad.ink)),
          const SizedBox(height: SwadSpacing.md),
          switch (top) {
            AsyncData(:final value) when value.isEmpty => Text('Nothing sold yet.',
                style: TextStyle(color: context.swad.inkSoft)),
            AsyncData(:final value) => Column(
                children: [
                  for (final row in value.take(10))
                    ListTile(
                      dense: true,
                      title: Text(_str(row, 'name_en', fallback: _str(row, 'name'))),
                      trailing: Text('${_num(row, 'quantity')} sold'),
                    ),
                ],
              ),
            AsyncError() => Text('Could not load top sellers.',
                style: TextStyle(color: context.swad.crimson)),
            _ => const Center(child: CircularProgressIndicator()),
          },
        ],
      ),
    );
  }

  Widget _summaryCards(BuildContext context, Map<String, dynamic> s) {
    // The report endpoint's exact key names are not pinned by a Dart model, so
    // each value is read defensively — a renamed field must show a dash, not
    // crash the manager's only view of the day.
    final revenue = _decimal(s, ['total_revenue', 'revenue', 'gross']);
    final orders = _num(s, 'total_orders', alt: 'orders');
    final average = _decimal(s, ['average_order_value', 'avg_order_value']);

    return Wrap(
      spacing: SwadSpacing.lg,
      runSpacing: SwadSpacing.lg,
      children: [
        _statCard(context, 'Revenue today',
            revenue == null ? '—' : 'Rs ${Money.format(revenue)}'),
        _statCard(context, 'Orders', orders?.toString() ?? '—'),
        _statCard(context, 'Average bill',
            average == null ? '—' : 'Rs ${Money.format(average)}'),
      ],
    );
  }

  Widget _statCard(BuildContext context, String label, String value) {
    final c = context.swad;
    return Container(
      width: 200,
      padding: const EdgeInsets.all(SwadSpacing.lg),
      decoration: BoxDecoration(
        color: c.paper,
        border: Border.all(color: c.border),
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        boxShadow: SwadShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: TextStyle(fontSize: 12, color: c.inkSoft)),
          const SizedBox(height: SwadSpacing.sm),
          Text(value,
              style: TextStyle(
                  fontSize: 22, fontWeight: FontWeight.bold, color: c.ink)),
        ],
      ),
    );
  }

  Widget _errorCard(BuildContext context, Object error) => Container(
        padding: const EdgeInsets.all(SwadSpacing.lg),
        decoration: BoxDecoration(
          color: context.swad.crimsonLight,
          borderRadius: BorderRadius.circular(SwadRadius.lg),
        ),
        child: Text('Could not load today\'s figures.\n$error',
            style: TextStyle(color: context.swad.crimson, fontSize: 12)),
      );
}

/// Menu availability — the one admin action needed mid-service.
class _MenuTab extends ConsumerStatefulWidget {
  const _MenuTab();

  @override
  ConsumerState<_MenuTab> createState() => _MenuTabState();
}

class _MenuTabState extends ConsumerState<_MenuTab> {
  String _query = '';
  final _pending = <String>{};

  Future<void> _toggle(MenuItem item) async {
    if (!ref.read(connectivityStateProvider)) {
      // Availability is not queued deliberately: an offline toggle would let two
      // tills disagree about what the kitchen can make, and the outbox has no
      // entry kind for it. Better to refuse than to silently diverge.
      _toast('Cannot change availability while offline.', isError: true);
      return;
    }
    setState(() => _pending.add(item.id));
    try {
      await ref.read(menuServiceProvider).toggleAvailability(item.id);
      ref.invalidate(menuItemsProvider);
      _toast('${item.nameEn} is now '
          '${item.isAvailable ? 'sold out' : 'available'}.');
    } on ApiException catch (e) {
      _toast(e.message, isError: true);
    } finally {
      if (mounted) setState(() => _pending.remove(item.id));
    }
  }

  void _toast(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(message),
      backgroundColor: isError ? context.swad.crimson : null,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final items = ref.watch(menuItemsProvider);
    final q = _query.trim().toLowerCase();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(SwadSpacing.md),
          child: TextField(
            onChanged: (v) => setState(() => _query = v),
            decoration: const InputDecoration(
              hintText: 'Search the menu',
              prefixIcon: Icon(Icons.search, size: 18),
              isDense: true,
            ),
          ),
        ),
        Expanded(
          child: switch (items) {
            AsyncData(:final value) => ListView(
                children: [
                  for (final item in value.where((i) =>
                      q.isEmpty ||
                      i.nameEn.toLowerCase().contains(q) ||
                      i.nameNe.contains(q)))
                    SwitchListTile(
                      key: ValueKey('admin-item-${item.id}'),
                      value: item.isAvailable,
                      onChanged: _pending.contains(item.id)
                          ? null
                          : (_) => _toggle(item),
                      title: Text(item.nameEn),
                      subtitle: Text('Rs ${Money.format(item.effectivePrice)}'),
                      secondary: item.isAvailable
                          ? null
                          : const StatusPill(
                              label: 'SOLD OUT', tone: StatusTone.danger),
                    ),
                ],
              ),
            AsyncError(:final error) => Center(
                child: Text('Could not load the menu.\n$error',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: context.swad.crimson)),
              ),
            _ => const Center(child: CircularProgressIndicator()),
          },
        ),
      ],
    );
  }
}

class _TablesTab extends ConsumerWidget {
  const _TablesTab();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tables = ref.watch(tablesProvider);

    return switch (tables) {
      AsyncData(:final value) => GridView.builder(
          padding: const EdgeInsets.all(SwadSpacing.lg),
          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
            maxCrossAxisExtent: 180,
            mainAxisExtent: 96,
            crossAxisSpacing: SwadSpacing.md,
            mainAxisSpacing: SwadSpacing.md,
          ),
          itemCount: value.length,
          itemBuilder: (_, i) {
            final t = value[i];
            return Container(
              padding: const EdgeInsets.all(SwadSpacing.md),
              decoration: BoxDecoration(
                color: context.swad.paper,
                border: Border.all(color: context.swad.border),
                borderRadius: BorderRadius.circular(SwadRadius.lg),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(t.name,
                      style: const TextStyle(fontWeight: FontWeight.bold)),
                  StatusPill.tableStatus(t.status),
                ],
              ),
            );
          },
        ),
      AsyncError(:final error) => Center(
          child: Text('Could not load tables.\n$error',
              textAlign: TextAlign.center,
              style: TextStyle(color: context.swad.crimson)),
        ),
      _ => const Center(child: CircularProgressIndicator()),
    };
  }
}

// ── Defensive readers for untyped report payloads ─────────────────────────────

String _str(Map<String, dynamic> m, String key, {String fallback = ''}) {
  final v = m[key];
  return v is String && v.isNotEmpty ? v : fallback;
}

num? _num(Map<String, dynamic> m, String key, {String? alt}) {
  final v = m[key] ?? (alt == null ? null : m[alt]);
  if (v is num) return v;
  if (v is String) return num.tryParse(v);
  return null;
}

/// Reads a money value under any of [keys].
///
/// Goes through [Money.parse] rather than `double.parse` — a report figure that
/// round-trips through binary floating point is exactly the bug the money layer
/// exists to prevent. `Money.parse` returns zero for anything it cannot read, so
/// an unparseable value is reported as Rs 0.00 rather than crashing the view;
/// a MISSING key still returns null so the card shows a dash instead of
/// claiming the cafe took nothing.
Decimal? _decimal(Map<String, dynamic> m, List<String> keys) {
  for (final key in keys) {
    final v = m[key];
    if (v != null) return Money.parse(v);
  }
  return null;
}
