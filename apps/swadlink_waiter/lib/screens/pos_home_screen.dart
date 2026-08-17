import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import '../providers.dart';
import '../sync/connectivity_watcher.dart';
import 'orders_screen_wrapper.dart';
import 'tables_screen_wrapper.dart';

class PosHomeScreen extends ConsumerStatefulWidget {
  const PosHomeScreen({super.key, this.appendOrderId});
  final String? appendOrderId;
  @override
  ConsumerState<PosHomeScreen> createState() => _State();
}

class _State extends ConsumerState<PosHomeScreen> {
  Cart cart = const Cart();
  bool busy = false;
  Set<String> favourites = {};
  List<String> recent = [];
  @override
  void initState() {
    super.initState();
    final prefs = ref.read(sharedPreferencesProvider);
    favourites = (prefs.getStringList('waiterFavourites') ?? const []).toSet();
    recent = prefs.getStringList('waiterRecent') ?? const [];
  }

  void _toggleFavourite(String id) {
    setState(
      () =>
          favourites.contains(id) ? favourites.remove(id) : favourites.add(id),
    );
    ref
        .read(sharedPreferencesProvider)
        .setStringList('waiterFavourites', favourites.toList());
  }

  void _remember(String id) {
    setState(
      () => recent = [id, ...recent.where((e) => e != id)].take(12).toList(),
    );
    ref.read(sharedPreferencesProvider).setStringList('waiterRecent', recent);
  }

  Future<void> _context() async {
    final tables =
        ref.read(tablesFutureProvider).valueOrNull ?? const <CafeTable>[];
    final currentUserId = ref.read(currentUserProvider).valueOrNull?.id;
    final hasMyTables = tables.any(
      (table) => table.assignedStaffId == currentUserId,
    );
    final name = TextEditingController(text: cart.customerName),
        phone = TextEditingController(text: cart.customerPhone);
    var showMyTables = hasMyTables;
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final visibleTables = showMyTables
              ? tables
                    .where((table) => table.assignedStaffId == currentUserId)
                    .toList()
              : tables;
          return SafeArea(
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                16,
                16,
                16,
                MediaQuery.viewInsetsOf(ctx).bottom + 16,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Order context',
                    style: Theme.of(ctx).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 12),
                  SegmentedButton<OrderType>(
                    segments: const [
                      ButtonSegment(
                        value: OrderType.dineIn,
                        label: Text('Dine in'),
                        icon: Icon(Icons.table_restaurant),
                      ),
                      ButtonSegment(
                        value: OrderType.takeaway,
                        label: Text('Takeaway'),
                        icon: Icon(Icons.shopping_bag),
                      ),
                    ],
                    selected: {cart.orderType},
                    onSelectionChanged: (selection) {
                      setState(
                        () => cart = cart.withOrderType(selection.first),
                      );
                      setSheetState(() {});
                    },
                  ),
                  if (cart.orderType == OrderType.dineIn) ...[
                    const SizedBox(height: 12),
                    SegmentedButton<bool>(
                      segments: const [
                        ButtonSegment(
                          value: true,
                          label: Text('My Tables'),
                          icon: Icon(Icons.person_pin_circle),
                        ),
                        ButtonSegment(
                          value: false,
                          label: Text('All floor'),
                          icon: Icon(Icons.grid_view),
                        ),
                      ],
                      selected: {showMyTables},
                      onSelectionChanged: (selection) =>
                          setSheetState(() => showMyTables = selection.first),
                    ),
                    if (!hasMyTables)
                      const Padding(
                        padding: EdgeInsets.only(top: 8),
                        child: Text(
                          'No tables are assigned to you yet. Showing all floor tables.',
                        ),
                      ),
                    const SizedBox(height: 8),
                    SizedBox(
                      height: 280,
                      child: ListView(
                        children: [
                          for (final table in visibleTables)
                            ListTile(
                              title: Text(table.name),
                              subtitle: Text(table.floor ?? 'Main floor'),
                              trailing: table.assignedStaffId == currentUserId
                                  ? const Chip(label: Text('My table'))
                                  : null,
                              onTap: () {
                                setState(
                                  () => cart = cart.withTable(
                                    table.id,
                                    table.name,
                                  ),
                                );
                                Navigator.pop(ctx);
                              },
                            ),
                        ],
                      ),
                    ),
                  ] else ...[
                    const SizedBox(height: 12),
                    TextField(
                      controller: name,
                      decoration: const InputDecoration(
                        labelText: 'Customer name (optional)',
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: phone,
                      keyboardType: TextInputType.phone,
                      decoration: const InputDecoration(
                        labelText: 'Phone (optional)',
                      ),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: () {
                        setState(
                          () => cart = cart.withTakeawayCustomer(
                            name: name.text.trim(),
                            phone: phone.text.trim(),
                          ),
                        );
                        Navigator.pop(ctx);
                      },
                      child: const Text('Use takeaway details'),
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
    name.dispose();
    phone.dispose();
  }

  Future<void> _review() async {
    final notes = TextEditingController(text: cart.kitchenNotes);
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          MediaQuery.viewInsetsOf(ctx).bottom + 20,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Review kitchen ticket',
              style: Theme.of(ctx).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              cart.orderType == OrderType.dineIn
                  ? (cart.tableName ?? 'Select a table')
                  : 'Takeaway',
            ),
            const SizedBox(height: 12),
            for (final l in cart.lines)
              Text(
                '${l.quantity} × ${l.item.nameEn}${l.instructions == null ? '' : ' — ${l.instructions}'}',
              ),
            const SizedBox(height: 12),
            TextField(
              controller: notes,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'Kitchen notes'),
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Send to Kitchen'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    setState(() => cart = cart.withNotes(kitchenNotes: notes.text));
    await _send();
  }

  Future<void> _send() async {
    setState(() => busy = true);
    try {
      if (widget.appendOrderId != null) {
        await ref
            .read(orderServiceProvider)
            .append(
              widget.appendOrderId!,
              items: cart.lines
                  .map(
                    (l) => NewOrderLine(
                      menuItemId: l.item.id,
                      quantity: l.quantity,
                      instructions: l.instructions,
                    ),
                  )
                  .toList(),
              kitchenNotes: cart.kitchenNotes,
            );
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('New kitchen ticket sent.')),
          );
        }
      } else {
        final result = await ref.read(billingServiceProvider).createOrder(cart);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                result.queued
                    ? 'Waiting to sync — not yet delivered to the kitchen.'
                    : 'Kitchen received the order.',
              ),
            ),
          );
        }
      }
      await HapticFeedback.mediumImpact();
      if (mounted) {
        setState(
          () => cart = Cart(
            orderType: cart.orderType,
            tableId: cart.tableId,
            tableName: cart.tableName,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final menu = ref.watch(menuDataFutureProvider);
    final online = ref.watch(connectivityStateProvider);
    final queued = ref.watch(outboxPendingCountProvider);
    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.appendOrderId != null
              ? 'Add kitchen ticket'
              : cart.orderType == OrderType.dineIn
              ? (cart.tableName ?? 'Select table')
              : 'Takeaway',
        ),
        actions: [
          if (widget.appendOrderId == null)
            TextButton.icon(
              onPressed: _context,
              icon: const Icon(Icons.swap_horiz),
              label: const Text('Context'),
            ),
        ],
      ),
      body: menu.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('$e')),
        data: (d) => PosScreen(
          categories: d.$1,
          items: d.$2,
          cart: cart,
          onCartChanged: (c) => setState(() => cart = c),
          onSubmit: _review,
          submitLabel: 'Send to Kitchen',
          isOnline: online,
          queuedCount: queued,
          busy: busy,
          favouriteIds: favourites,
          recentIds: recent,
          onToggleFavourite: _toggleFavourite,
          onItemSelected: _remember,
        ),
      ),
    );
  }
}
