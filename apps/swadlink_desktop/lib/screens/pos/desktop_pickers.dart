import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';

/// Picks the table a dine-in bill belongs to.
///
/// This closes a real hole rather than prettifying one. [Cart.blockedReason]
/// refuses to submit a dine-in cart without a table, and the till had no table
/// control anywhere — so a walk-in dine-in sale could not be sent to the kitchen
/// or settled at all. `tablesProvider` already existed and nothing consumed it.
///
/// Returns the chosen table, or null if the sheet was dismissed. A deliberate
/// null result (via "No table") is signalled by [DesktopTablePicker.cleared].
class DesktopTablePicker extends ConsumerStatefulWidget {
  const DesktopTablePicker({super.key, this.selectedTableId});

  final String? selectedTableId;

  /// Sentinel meaning "the cashier chose to detach the table", as distinct from
  /// dismissing the dialog and changing nothing.
  static const cleared = CafeTable(
    id: '',
    name: '',
    capacity: 0,
    status: TableStatus.available,
    qrToken: '',
  );

  @override
  ConsumerState<DesktopTablePicker> createState() => _DesktopTablePickerState();
}

class _DesktopTablePickerState extends ConsumerState<DesktopTablePicker> {
  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final tablesAsync = ref.watch(tablesProvider);

    return _PickerFrame(
      title: 'Select table',
      subtitle: 'Dine-in bills need a table so the floor and the kitchen agree.',
      width: 560,
      trailing: widget.selectedTableId == null
          ? null
          : TextButton.icon(
              key: const ValueKey('table-picker-clear'),
              onPressed: () =>
                  Navigator.of(context).pop(DesktopTablePicker.cleared),
              icon: Icon(Icons.link_off_rounded, size: 15, color: c.crimson),
              label: Text('No table', style: TextStyle(color: c.crimson)),
            ),
      child: tablesAsync.when(
        loading: () => const SizedBox(
          height: 200,
          child: Center(child: CircularProgressIndicator()),
        ),
        error: (e, _) => SizedBox(
          height: 220,
          child: SwadEmptyState(
            icon: Icons.cloud_off_rounded,
            title: 'Could not load tables',
            message: 'The floor plan is not in the offline mirror yet. '
                'Connect once, or bill this as takeaway.',
            tone: StatusTone.danger,
            compact: true,
            action: OutlinedButton(
              onPressed: () => ref.invalidate(tablesProvider),
              child: const Text('Retry'),
            ),
          ),
        ),
        data: (tables) {
          if (tables.isEmpty) {
            return const SizedBox(
              height: 220,
              child: SwadEmptyState(
                icon: Icons.table_restaurant_outlined,
                title: 'No tables set up',
                message: 'Add tables in the admin panel, or bill this as '
                    'takeaway.',
                compact: true,
              ),
            );
          }

          // Group by floor so a multi-storey cafe does not get one flat grid.
          final byFloor = <String, List<CafeTable>>{};
          for (final t in tables) {
            byFloor.putIfAbsent(t.floor ?? 'Main', () => []).add(t);
          }
          final floors = byFloor.keys.toList()..sort();

          return ConstrainedBox(
            constraints: const BoxConstraints(maxHeight: 420),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final floor in floors) ...[
                    if (floors.length > 1)
                      Padding(
                        padding: const EdgeInsets.only(
                            bottom: SwadSpacing.sm, top: SwadSpacing.sm),
                        child: SwadSectionHeader(label: floor),
                      ),
                    GridView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate:
                          const SliverGridDelegateWithMaxCrossAxisExtent(
                        maxCrossAxisExtent: 128,
                        mainAxisExtent: 84,
                        crossAxisSpacing: SwadSpacing.sm,
                        mainAxisSpacing: SwadSpacing.sm,
                      ),
                      itemCount: byFloor[floor]!.length,
                      itemBuilder: (_, i) {
                        final table = byFloor[floor]![i];
                        return _TableTile(
                          table: table,
                          selected: table.id == widget.selectedTableId,
                          onTap: () => Navigator.of(context).pop(table),
                        );
                      },
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _TableTile extends StatelessWidget {
  const _TableTile({
    required this.table,
    required this.selected,
    required this.onTap,
  });

  final CafeTable table;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    // Occupied is not disabled: a cashier settling a table a waiter opened is
    // the single most common till action, and that table is occupied by
    // definition.
    final tone = switch (table.status) {
      TableStatus.available => StatusTone.success,
      TableStatus.occupied => StatusTone.warning,
      TableStatus.reserved => StatusTone.info,
      _ => StatusTone.neutral,
    };
    final resolved = c.toneOf(tone);

    return SwadCard(
      key: ValueKey('table-${table.id}'),
      tone: tone,
      selected: selected,
      onTap: onTap,
      padding: const EdgeInsets.all(SwadSpacing.sm + 2),
      semanticLabel: '${table.name}, ${table.status.wire}, '
          'seats ${table.capacity}',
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
                    fontSize: SwadType.subtitle,
                    color: c.ink,
                  ),
                ),
              ),
              if (selected)
                Icon(Icons.check_circle_rounded, size: 15, color: c.saffron),
            ],
          ),
          Row(
            children: [
              Icon(Icons.people_outline_rounded, size: 12, color: c.inkSoft),
              const SizedBox(width: 3),
              Text(
                '${table.capacity}',
                style: TextStyle(fontSize: SwadType.overline, color: c.inkSoft),
              ),
              const Spacer(),
              Text(
                switch (table.status) {
                  TableStatus.available => 'FREE',
                  TableStatus.occupied => 'BUSY',
                  TableStatus.reserved => 'RSVD',
                  TableStatus.cleaning => 'CLEAN',
                  _ => '—',
                },
                style: TextStyle(
                  fontSize: SwadType.micro,
                  fontWeight: FontWeight.w800,
                  color: resolved.fg,
                  letterSpacing: 0.4,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Attaches a customer to the bill.
///
/// Needed for loyalty and, critically, for khata: settling on credit requires a
/// named customer, and the till previously had no way to name one — so khata was
/// unreachable from the desktop app despite being fully implemented beneath it.
class DesktopCustomerPicker extends ConsumerStatefulWidget {
  const DesktopCustomerPicker({super.key, this.selected});

  final Customer? selected;

  /// Sentinel meaning "detach the customer".
  static final cleared = Customer(
    id: '',
    phone: '',
    loyaltyPoints: 0,
    khataBalance: Decimal.zero,
    totalVisits: 0,
    totalSpent: Decimal.zero,
  );

  @override
  ConsumerState<DesktopCustomerPicker> createState() =>
      _DesktopCustomerPickerState();
}

class _DesktopCustomerPickerState
    extends ConsumerState<DesktopCustomerPicker> {
  final _search = TextEditingController();
  var _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final results = ref.watch(customerSearchProvider(_query));

    return _PickerFrame(
      title: 'Attach customer',
      subtitle: 'Needed for khata (credit) and loyalty points.',
      width: 520,
      trailing: widget.selected == null
          ? null
          : TextButton.icon(
              key: const ValueKey('customer-picker-clear'),
              onPressed: () =>
                  Navigator.of(context).pop(DesktopCustomerPicker.cleared),
              icon: Icon(Icons.person_off_outlined, size: 15, color: c.crimson),
              label: Text('Remove', style: TextStyle(color: c.crimson)),
            ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            key: const ValueKey('customer-search'),
            controller: _search,
            autofocus: true,
            onChanged: (v) => setState(() => _query = v),
            decoration: InputDecoration(
              hintText: 'Search by name or phone',
              prefixIcon:
                  Icon(Icons.search_rounded, size: 18, color: c.inkSoft),
              isDense: true,
            ),
          ),
          const SizedBox(height: SwadSpacing.md),
          SizedBox(
            height: 320,
            child: results.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (e, _) => SwadEmptyState(
                icon: Icons.cloud_off_rounded,
                title: 'Cannot search customers',
                message: 'This needs a connection. Take payment by another '
                    'method, or settle without a customer.',
                tone: StatusTone.danger,
                compact: true,
              ),
              data: (customers) {
                if (customers.isEmpty) {
                  return SwadEmptyState(
                    icon: Icons.person_search_outlined,
                    title: _query.isEmpty
                        ? 'No customers yet'
                        : 'No match for "$_query"',
                    message: _query.isEmpty
                        ? 'Customers are added when they first pay by phone.'
                        : 'Check the spelling, or try the phone number.',
                    compact: true,
                  );
                }
                return ListView.separated(
                  itemCount: customers.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: SwadSpacing.xs + 2),
                  itemBuilder: (_, i) => _CustomerRow(
                    customer: customers[i],
                    selected: customers[i].id == widget.selected?.id,
                    onTap: () => Navigator.of(context).pop(customers[i]),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _CustomerRow extends StatelessWidget {
  const _CustomerRow({
    required this.customer,
    required this.selected,
    required this.onTap,
  });

  final Customer customer;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final owes = customer.khataBalance > Decimal.zero;

    return SwadCard(
      key: ValueKey('customer-${customer.id}'),
      selected: selected,
      onTap: onTap,
      padding: const EdgeInsets.all(SwadSpacing.sm + 2),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: c.saffronLight,
              borderRadius: BorderRadius.circular(SwadRadius.sm),
            ),
            child: Text(
              (customer.name?.trim().isNotEmpty ?? false)
                  ? customer.name!.trim()[0].toUpperCase()
                  : '#',
              style: TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: SwadType.bodySmall,
                color: c.saffronDark,
              ),
            ),
          ),
          const SizedBox(width: SwadSpacing.md - 2),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  customer.displayName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: SwadType.bodySmall,
                    color: c.ink,
                  ),
                ),
                Text(
                  '${customer.phone} · ${customer.loyaltyPoints} pts',
                  style:
                      TextStyle(fontSize: SwadType.overline, color: c.inkSoft),
                ),
              ],
            ),
          ),
          // An outstanding khata balance is the thing a cashier most needs to
          // see before attaching this customer to another credit sale.
          if (owes)
            Container(
              padding: const EdgeInsets.symmetric(
                  horizontal: SwadSpacing.sm, vertical: 3),
              decoration: BoxDecoration(
                color: c.crimsonLight,
                borderRadius: BorderRadius.circular(SwadRadius.pill),
              ),
              child: Row(
                children: [
                  Icon(Icons.menu_book_rounded, size: 11, color: c.crimson),
                  const SizedBox(width: 4),
                  Text(
                    'Owes ${Money.format(customer.khataBalance)}',
                    style: TextStyle(
                      fontSize: SwadType.micro,
                      fontWeight: FontWeight.w700,
                      color: c.crimson,
                      fontFeatures: SwadType.tabular,
                    ),
                  ),
                ],
              ),
            ),
          if (selected) ...[
            const SizedBox(width: SwadSpacing.sm),
            Icon(Icons.check_circle_rounded, size: 17, color: c.saffron),
          ],
        ],
      ),
    );
  }
}

/// Shared chrome for the pickers: a titled dialog with a consistent header.
class _PickerFrame extends StatelessWidget {
  const _PickerFrame({
    required this.title,
    required this.subtitle,
    required this.child,
    required this.width,
    this.trailing,
  });

  final String title;
  final String subtitle;
  final Widget child;
  final double width;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return Dialog(
      backgroundColor: c.paper,
      child: Container(
        width: width,
        padding: const EdgeInsets.all(SwadSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: TextStyle(
                          fontFamily: SwadType.display,
                          package: SwadType.package,
                          fontFamilyFallback: SwadType.fallback,
                          fontSize: SwadType.title,
                          fontWeight: FontWeight.w700,
                          fontVariations: const [FontVariation('wght', 700)],
                          color: c.ink,
                          letterSpacing: -0.3,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        subtitle,
                        style: TextStyle(
                            fontSize: SwadType.caption, color: c.inkSoft),
                      ),
                    ],
                  ),
                ),
                ?trailing,
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 18),
                  tooltip: 'Cancel (Esc)',
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const SizedBox(height: SwadSpacing.lg),
            child,
          ],
        ),
      ),
    );
  }
}
