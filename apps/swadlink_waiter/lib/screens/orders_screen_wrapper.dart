import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import 'package:swadlink_core/swadlink_core.dart';
import '../providers.dart';
import '../sync/connectivity_watcher.dart';
import 'waiter_shell.dart';

/// Menu, network-first with an offline-mirror fallback.
///
/// A waiter must be able to build an order with no connection — that is the
/// whole point of the mirror. A successful fetch refreshes it.
final menuDataFutureProvider = FutureProvider.autoDispose((ref) async {
  final mirror = ref.watch(driftMirrorStoreProvider);
  final menuService = ref.watch(menuServiceProvider);
  try {
    final categories = await menuService.categories();
    final items = await menuService.items(availableOnly: true);
    await mirror.upsertCategories(categories);
    await mirror.upsertMenuItems(items);
    return (categories, items);
  } catch (_) {
    return (await mirror.categoriesAll(), await mirror.menuItemsAll());
  }
});

class OrdersScreenWrapper extends ConsumerStatefulWidget {
  const OrdersScreenWrapper({super.key, required this.tableId});

  /// The table this order is being taken for. Named for what it is: the route
  /// param was previously called `orderId` while carrying a table id, which is
  /// how it ended up passed as `tableId` to order creation by accident.
  final String tableId;

  @override
  ConsumerState<OrdersScreenWrapper> createState() => _OrdersScreenWrapperState();
}

class _OrdersScreenWrapperState extends ConsumerState<OrdersScreenWrapper> {
  late Cart _cart = _emptyCart();
  bool _busy = false;

  /// A cart pre-bound to this table. `tableId` must live on the Cart itself —
  /// `Cart.toCreateBody()` is what BillingService sends, so a cart without it
  /// produces an order detached from any table.
  Cart _emptyCart() => Cart(
        orderType: OrderType.dineIn,
        tableId: widget.tableId,
      );

  void _onCartChanged(Cart cart) {
    setState(() => _cart = cart);
  }

  Future<void> _submitOrder() async {
    if (_cart.isEmpty) return;

    setState(() => _busy = true);
    try {
      // Route through BillingService, NOT OrderService directly. BillingService
      // owns the offline path: when there is no connection (or the request
      // fails transiently) it queues the order in the outbox with a
      // client_order_id instead of throwing, so a waiter on bad wifi does not
      // lose the table's order. Calling OrderService.create() here would
      // simply fail offline.
      final billing = ref.read(billingServiceProvider);
      final result = await billing.createOrder(_cart);

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(result.queued
              ? 'No connection — order queued and will sync automatically'
              : 'Order sent'),
        ),
      );
      setState(() => _cart = _emptyCart());
      context.pop();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final menuAsync = ref.watch(menuDataFutureProvider);
    final isOnline = ref.watch(connectivityStateProvider);
    final queuedCount = ref.watch(outboxPendingCountProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('New order'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          tooltip: 'Back to tables',
          onPressed: () => context.pop(),
        ),
        actions: const [
          // The reason this exists: this screen is pushed above the bottom bar,
          // so without a bell here a waiter mid-order cannot see that another
          // table is calling — and call-waiter alerts bypass Do Not Disturb
          // precisely because they will not wait.
          WaiterAlertBell(),
          SizedBox(width: SwadSpacing.xs),
        ],
      ),
      body: menuAsync.when(
        data: (data) {
          final (categories, items) = data;
          return PosScreen(
            categories: categories,
            items: items,
            cart: _cart,
            onCartChanged: _onCartChanged,
            onSubmit: _submitOrder,
            onSettle: () {}, // settlement flow goes here
            isOnline: isOnline,
            queuedCount: queuedCount,
            busy: _busy,
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, st) => Center(child: Text('Error: $e')),
      ),
    );
  }
}
