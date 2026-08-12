import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Provider ──────────────────────────────────────────────────────────────────

final _customersProvider = FutureProvider.autoDispose<List<Customer>>(
    (ref) => ref.watch(customerServiceProvider).list());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminCustomersPage extends ConsumerStatefulWidget {
  const AdminCustomersPage({super.key});

  @override
  ConsumerState<AdminCustomersPage> createState() =>
      _AdminCustomersPageState();
}

class _AdminCustomersPageState extends ConsumerState<AdminCustomersPage> {
  String _search = '';

  @override
  Widget build(BuildContext context) {
    final customers = ref.watch(_customersProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Customers',
      subtitle: 'View and manage your customer base',
      onRefresh: () async => ref.invalidate(_customersProvider),
      child: Column(
        children: [
          // KPI strip
          customers.when(
            data: (list) {
              final withKhata =
                  list.where((c) => c.khataCreditLimit != null).length;
              return Row(children: [
                Expanded(
                    child: StatCard(
                        label: 'Total Customers',
                        value: '${list.length}',
                        icon: Icons.groups_outlined)),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                    child: StatCard(
                        label: 'With Khata Account',
                        value: '$withKhata',
                        icon: Icons.account_balance_wallet_outlined,
                        accent: c.saffron)),
              ]);
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
          const SizedBox(height: SwadSpacing.xl),

          // Search
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search by name or phone…',
              prefixIcon: Icon(Icons.search, size: 18),
              isDense: true,
            ),
            onChanged: (v) => setState(() => _search = v),
          ),
          const SizedBox(height: SwadSpacing.lg),

          // List
          AdminSection(
            title: 'All Customers',
            trailing: customers.when(
              data: (list) => Text('${list.length} records',
                  style: TextStyle(fontSize: 12, color: c.inkSoft)),
              loading: () => const SizedBox.shrink(),
              error: (_, __) => const SizedBox.shrink(),
            ),
            padding: EdgeInsets.zero,
            child: AdminAsync<List<Customer>>(
              value: customers,
              onRetry: () => ref.invalidate(_customersProvider),
              emptyTitle: 'No customers yet',
              emptyHint: 'Customers appear here after their first order.',
              data: (list) {
                final filtered = list.where((cust) {
                  if (_search.isEmpty) return true;
                  final q = _search.toLowerCase();
                  return (cust.name ?? '').toLowerCase().contains(q) ||
                      cust.phone.contains(q);
                }).toList();

                if (filtered.isEmpty) {
                  return Padding(
                    padding: const EdgeInsets.all(SwadSpacing.xl),
                    child: Center(
                        child: Text('No customers match.',
                            style: TextStyle(color: c.inkSoft))),
                  );
                }

                return Column(
                  children: filtered.asMap().entries.map((e) {
                    final cust = e.value;
                    final isLast = e.key == filtered.length - 1;
                    return _CustomerRow(customer: cust, isLast: isLast);
                  }).toList(),
                );
              },
            ),
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }
}

// ── Customer Row ──────────────────────────────────────────────────────────────

class _CustomerRow extends StatelessWidget {
  const _CustomerRow({required this.customer, required this.isLast});
  final Customer customer;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final initials = (customer.name?.isNotEmpty == true)
        ? customer.name![0].toUpperCase()
        : customer.phone.isNotEmpty
            ? customer.phone[0]
            : '?';

    return Container(
      decoration: isLast
          ? null
          : BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.lg, vertical: SwadSpacing.md),
      child: Row(children: [
        CircleAvatar(
          radius: 20,
          backgroundColor: c.saffronLight,
          child: Text(initials,
              style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 14,
                  color: c.saffronDark)),
        ),
        const SizedBox(width: SwadSpacing.md),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(customer.name ?? 'Unknown',
                style: const TextStyle(
                    fontWeight: FontWeight.bold, fontSize: 13)),
            Text(customer.phone,
                style: TextStyle(fontSize: 12, color: c.inkSoft)),
          ]),
        ),
        if (customer.khataCreditLimit != null) ...[
          StatusPill(label: 'KHATA', tone: StatusTone.info),
          const SizedBox(width: SwadSpacing.sm),
        ],
        if (customer.createdAt != null)
          Text(
            _formatDate(customer.createdAt!),
            style: TextStyle(fontSize: 11, color: c.inkSoft),
          ),
      ]),
    );
  }

  String _formatDate(DateTime d) {
    return '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
  }
}
