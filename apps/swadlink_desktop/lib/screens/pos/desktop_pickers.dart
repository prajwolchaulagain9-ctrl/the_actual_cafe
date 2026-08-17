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
  final _phoneController = TextEditingController();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  
  var _query = '';
  var _isCreatingNew = false;
  var _submitting = false;
  String? _formError;
  Customer? _duplicateCustomer;

  @override
  void dispose() {
    _search.dispose();
    _phoneController.dispose();
    _nameController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  void _checkDuplicatePhone(String phoneStr) async {
    final trimmed = phoneStr.trim();
    if (trimmed.length < 7) {
      if (_duplicateCustomer != null) {
        setState(() => _duplicateCustomer = null);
      }
      return;
    }
    try {
      final list = await ref.read(customerServiceProvider).list(search: trimmed);
      final exactMatch = list.where((c) => c.phone.replaceAll(RegExp(r'\s+'), '') == trimmed.replaceAll(RegExp(r'\s+'), '')).firstOrNull;
      if (mounted) {
        setState(() => _duplicateCustomer = exactMatch);
      }
    } catch (_) {}
  }

  Future<void> _handleCreateCustomer() async {
    final phone = _phoneController.text.trim();
    final name = _nameController.text.trim();
    final email = _emailController.text.trim();

    if (phone.isEmpty) {
      setState(() => _formError = 'Phone number is required.');
      return;
    }

    if (_duplicateCustomer != null) {
      Navigator.of(context).pop(_duplicateCustomer);
      return;
    }

    setState(() {
      _submitting = true;
      _formError = null;
    });

    try {
      final newCustomer = await ref.read(customerServiceProvider).create(
            phone: phone,
            name: name.isNotEmpty ? name : null,
            email: email.isNotEmpty ? email : null,
          );
      if (!mounted) return;
      Navigator.of(context).pop(newCustomer);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _formError = 'Failed to create customer: ${e.toString().replaceAll('ApiException: ', '')}';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final results = ref.watch(customerSearchProvider(_query));

    return _PickerFrame(
      title: _isCreatingNew ? 'Create new customer' : 'Attach customer',
      subtitle: _isCreatingNew
          ? 'Enter customer details. Phone number is required for identification.'
          : 'Needed for khata (credit) and loyalty points.',
      width: 540,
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
          Row(
            children: [
              Expanded(
                child: SwadSegmented<bool>(
                  segments: const [
                    (value: false, label: 'Search existing', icon: Icons.search_rounded),
                    (value: true, label: '+ Add new', icon: Icons.person_add_rounded),
                  ],
                  value: _isCreatingNew,
                  onChanged: (val) {
                    setState(() {
                      _isCreatingNew = val;
                      _formError = null;
                    });
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: SwadSpacing.md),

          if (!_isCreatingNew) ...[
            TextField(
              key: const ValueKey('customer-search'),
              controller: _search,
              autofocus: true,
              onChanged: (v) => setState(() => _query = v),
              decoration: InputDecoration(
                hintText: 'Search by name or phone',
                prefixIcon:
                    Icon(Icons.search_rounded, size: 18, color: c.inkSoft),
                suffixIcon: _query.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close_rounded, size: 16),
                        onPressed: () {
                          _search.clear();
                          setState(() => _query = '');
                        },
                      )
                    : null,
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
                    return Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        SwadEmptyState(
                          icon: Icons.person_search_outlined,
                          title: _query.isEmpty
                              ? 'No customers found'
                              : 'No customer matching "$_query"',
                          message: 'Create a new customer record to attach to this bill.',
                          compact: true,
                        ),
                        const SizedBox(height: SwadSpacing.md),
                        FilledButton.icon(
                          onPressed: () {
                            setState(() {
                              _isCreatingNew = true;
                              _phoneController.text = _query;
                              _checkDuplicatePhone(_query);
                            });
                          },
                          icon: const Icon(Icons.person_add_rounded, size: 16),
                          label: Text(_query.isNotEmpty ? 'Add "$_query" as new customer' : 'Add New Customer'),
                        ),
                      ],
                    );
                  }
                  return Column(
                    children: [
                      Expanded(
                        child: ListView.separated(
                          itemCount: customers.length,
                          separatorBuilder: (_, _) =>
                              const SizedBox(height: SwadSpacing.xs + 2),
                          itemBuilder: (_, i) => _CustomerRow(
                            customer: customers[i],
                            selected: customers[i].id == widget.selected?.id,
                            onTap: () => Navigator.of(context).pop(customers[i]),
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ] else ...[
            AnimatedContainer(
              duration: context.motion(SwadMotion.fast),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    key: const ValueKey('new-customer-phone'),
                    controller: _phoneController,
                    keyboardType: TextInputType.phone,
                    autofocus: true,
                    onChanged: _checkDuplicatePhone,
                    decoration: InputDecoration(
                      labelText: 'Phone Number *',
                      hintText: 'e.g. 9841234567',
                      prefixIcon: Icon(Icons.phone_rounded, size: 18, color: c.inkSoft),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: SwadSpacing.md),
                  TextField(
                    key: const ValueKey('new-customer-name'),
                    controller: _nameController,
                    textCapitalization: TextCapitalization.words,
                    decoration: InputDecoration(
                      labelText: 'Full Name (Optional)',
                      hintText: 'e.g. Ram Shrestha',
                      prefixIcon: Icon(Icons.person_rounded, size: 18, color: c.inkSoft),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: SwadSpacing.md),
                  TextField(
                    key: const ValueKey('new-customer-email'),
                    controller: _emailController,
                    keyboardType: TextInputType.emailAddress,
                    decoration: InputDecoration(
                      labelText: 'Email Address (Optional)',
                      hintText: 'e.g. customer@example.com',
                      prefixIcon: Icon(Icons.email_rounded, size: 18, color: c.inkSoft),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: SwadSpacing.md),

                  if (_duplicateCustomer != null)
                    Container(
                      padding: const EdgeInsets.all(SwadSpacing.md),
                      decoration: BoxDecoration(
                        color: c.turmericLight,
                        borderRadius: BorderRadius.circular(SwadRadius.md),
                        border: Border.all(color: c.turmeric.withValues(alpha: 0.5)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(Icons.warning_amber_rounded, size: 18, color: c.turmeric),
                              const SizedBox(width: SwadSpacing.xs),
                              Expanded(
                                child: Text(
                                  'Existing customer found!',
                                  style: TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: SwadType.bodySmall,
                                    color: c.ink,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'A customer with phone ${_duplicateCustomer!.phone} is already registered as "${_duplicateCustomer!.displayName}". Select existing to avoid duplicates.',
                            style: TextStyle(fontSize: SwadType.caption, color: c.inkSoft),
                          ),
                          const SizedBox(height: SwadSpacing.sm),
                          FilledButton.icon(
                            style: FilledButton.styleFrom(
                              backgroundColor: c.saffron,
                              minimumSize: const Size(0, 36),
                            ),
                            onPressed: () => Navigator.of(context).pop(_duplicateCustomer),
                            icon: const Icon(Icons.check_circle_rounded, size: 16),
                            label: Text('Select ${_duplicateCustomer!.displayName}'),
                          ),
                        ],
                      ),
                    ),

                  if (_formError != null) ...[
                    const SizedBox(height: SwadSpacing.sm),
                    Text(
                      _formError!,
                      style: TextStyle(color: c.crimson, fontSize: SwadType.caption, fontWeight: FontWeight.w600),
                    ),
                  ],

                  const SizedBox(height: SwadSpacing.lg),

                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      OutlinedButton(
                        onPressed: _submitting ? null : () => setState(() => _isCreatingNew = false),
                        child: const Text('Back to Search'),
                      ),
                      const SizedBox(width: SwadSpacing.sm),
                      FilledButton.icon(
                        key: const ValueKey('submit-create-customer'),
                        onPressed: (_submitting || _duplicateCustomer != null) ? null : _handleCreateCustomer,
                        icon: _submitting
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : const Icon(Icons.person_add_rounded, size: 16),
                        label: const Text('Create & Select'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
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
