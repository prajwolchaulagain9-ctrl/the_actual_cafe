import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';
import 'active_orders_sidebar.dart';
import 'pos/desktop_pickers.dart';
import 'pos/desktop_pos_panes.dart';
import 'pos/desktop_settle_dialog.dart';

/// The till's POS surface.
///
/// Owns the cart state, the settle flow, the printing, and the keyboard map.
/// The panes themselves are in `pos/desktop_pos_panes.dart`.
///
/// Three panes on a till: active orders, menu, cart. The orders rail folds away
/// below [SwadSizing.threePaneBreakpoint] so a 1024-wide laptop still gets a
/// usable menu and cart rather than three cramped columns.
///
/// The order of operations in [_settle] is the most important thing in this file
/// — see the comment there.
class PosScreenWrapper extends ConsumerStatefulWidget {
  const PosScreenWrapper({super.key});

  @override
  ConsumerState<PosScreenWrapper> createState() => _PosScreenWrapperState();
}

class _PosScreenWrapperState extends ConsumerState<PosScreenWrapper> {
  var _busy = false;

  /// The server (or local) order id for the cart currently on screen, once it
  /// has been sent to the kitchen. Null means nothing has been submitted yet.
  String? _openOrderId;

  /// True when [_openOrderId] is a LOCAL id that the server has never seen.
  /// The settle path needs this: settling a queued order must also queue, or it
  /// would POST to `/orders/{localId}/pay` and 404 forever.
  var _openOrderIsQueued = false;

  // Menu pane state. Held here rather than in the pane so the keyboard
  // shortcuts, which belong to the screen, can drive it.
  final _searchController = TextEditingController();
  final _searchFocus = FocusNode();
  String _query = '';
  String? _categoryId;

  @override
  void dispose() {
    _searchController.dispose();
    _searchFocus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cart = ref.watch(cartProvider);
    final items = ref.watch(menuItemsProvider);
    final categories = ref.watch(categoriesProvider);
    final minter = ref.watch(minterFutureProvider);

    // Billing is unavailable until the bill-number minter has resumed from
    // disk. Showing the POS before then would let a cashier settle a bill with
    // a sequence that restarts at 001 and duplicates a printed number.
    if (minter.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (minter.hasError) {
      return Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
          child: SwadEmptyState(
            icon: Icons.report_problem_rounded,
            title: 'Cannot start billing',
            message: 'The bill-number sequence could not be read from local '
                'storage, so this till cannot mint a bill number safely.\n\n'
                '${minter.error}',
            tone: StatusTone.danger,
            action: OutlinedButton(
              onPressed: () => ref.invalidate(minterFutureProvider),
              child: const Text('Try again'),
            ),
          ),
        ),
      );
    }

    return CallbackShortcuts(
      bindings: {
        // A cashier's hands are on the keyboard and the cash drawer. Every one
        // of these has a visible hint somewhere on screen.
        const SingleActivator(LogicalKeyboardKey.slash): _focusSearch,
        const SingleActivator(LogicalKeyboardKey.keyF, control: true):
            _focusSearch,
        const SingleActivator(LogicalKeyboardKey.escape): _clearSearch,
        const SingleActivator(LogicalKeyboardKey.f4): _openSettleSheet,
        const SingleActivator(LogicalKeyboardKey.enter, control: true):
            _openSettleSheet,
      },
      child: Focus(
        autofocus: true,
        child: Column(
          children: [
            ConnectionBanner(
              isOnline: ref.watch(connectivityStateProvider),
              queuedCount: ref.watch(outboxPendingCountProvider),
              isSyncing: ref.watch(syncingProvider),
            ),
            Expanded(
              child: Row(
                children: [
                  // Folded away on a narrow window: three columns at 1024 wide
                  // leaves the menu unusable, and the menu is the point.
                  if (context.isExtraWide)
                    ActiveOrdersSidebar(
                      selectedOrderId: _openOrderId,
                      onOrderSelected: (order) =>
                          _loadOrder(order, items.valueOrNull ?? const []),
                    ),
                  Expanded(
                    child: DesktopMenuPane(
                      categories: categories.valueOrNull ?? const [],
                      items: items.valueOrNull ?? const [],
                      cart: cart,
                      query: _query,
                      categoryId: _categoryId,
                      searchController: _searchController,
                      searchFocus: _searchFocus,
                      loading: items.isLoading && items.valueOrNull == null,
                      onQueryChanged: (v) => setState(() => _query = v),
                      onCategoryChanged: (id) =>
                          setState(() => _categoryId = id),
                      onItemTap: _add,
                    ),
                  ),
                  SizedBox(
                    width: SwadSizing.cartPaneWidth,
                    child: DesktopCartPane(
                      cart: cart,
                      busy: _busy,
                      orderSent: _openOrderId != null,
                      onQuantityChanged: (line, qty) => _updateCart(
                        cart.setQuantity(line.item.id, qty,
                            instructions: line.instructions),
                      ),
                      onRemove: (line) => _updateCart(
                        cart.remove(line.item.id,
                            instructions: line.instructions),
                      ),
                      onClear: _clearCart,
                      onOrderTypeChanged: (type) =>
                          _updateCart(cart.withOrderType(type)),
                      onPickTable: _pickTable,
                      onPickCustomer: _pickCustomer,
                      onSubmit: _submit,
                      onSettle: _openSettleSheet,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── Cart edits ─────────────────────────────────────────────────────────────

  void _updateCart(Cart next) => ref.read(cartProvider.notifier).state = next;

  void _add(MenuItem item) => _updateCart(ref.read(cartProvider).add(item));

  void _focusSearch() => _searchFocus.requestFocus();

  void _clearSearch() {
    _searchController.clear();
    setState(() => _query = '');
    _searchFocus.unfocus();
  }

  /// Clears the cart, and forgets any order it was attached to.
  ///
  /// Dropping [_openOrderId] matters: keeping it would attach the NEXT
  /// customer's items to the previous customer's order.
  Future<void> _clearCart() async {
    final cart = ref.read(cartProvider);
    // An order already sent to the kitchen is food being cooked. Clearing the
    // cart does not cancel it, and a cashier must not discover that later.
    if (_openOrderId != null && cart.isNotEmpty) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('Clear this bill?'),
          content: const Text(
            'This order has already gone to the kitchen. Clearing the screen '
            'does not cancel it — the food is still being made, and the bill '
            'will need settling from the active orders list.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: const Text('Keep it'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('Clear screen'),
            ),
          ],
        ),
      );
      if (!(confirmed ?? false)) return;
    }

    _updateCart(cart.clear());
    setState(() {
      _openOrderId = null;
      _openOrderIsQueued = false;
    });
  }

  /// Loads an existing server order into the POS cart for billing.
  void _loadOrder(Order order, List<MenuItem> menu) {
    final cart = Cart.fromOrder(order, menu);
    _updateCart(cart);
    setState(() {
      _openOrderId = order.id;
      _openOrderIsQueued = false; // server orders are never local-only
    });
  }

  // ── Attachments ────────────────────────────────────────────────────────────

  Future<void> _pickTable() async {
    final cart = ref.read(cartProvider);
    final picked = await showDialog<CafeTable>(
      context: context,
      builder: (_) => DesktopTablePicker(selectedTableId: cart.tableId),
    );
    if (picked == null) return; // dismissed, change nothing

    final current = ref.read(cartProvider);
    _updateCart(picked.id.isEmpty
        // The "No table" sentinel, as distinct from dismissing the dialog.
        ? current.withTable(null, null)
        : current.withTable(picked.id, picked.name));
  }

  Future<void> _pickCustomer() async {
    final cart = ref.read(cartProvider);
    final picked = await showDialog<Customer>(
      context: context,
      builder: (_) => DesktopCustomerPicker(selected: cart.customer),
    );
    if (picked == null) return;

    final current = ref.read(cartProvider);
    _updateCart(
        picked.id.isEmpty ? current.withCustomer(null) : current.withCustomer(picked));
  }

  // ── Kitchen ────────────────────────────────────────────────────────────────

  /// Sends the cart to the kitchen and prints a KOT.
  Future<void> _submit() async {
    final cart = ref.read(cartProvider);
    final blocked = cart.blockedReason;
    if (blocked != null) {
      _toast(blocked);
      return;
    }

    setState(() => _busy = true);
    try {
      final result = await ref.read(billingServiceProvider).createOrder(cart);
      _openOrderId = result.orderId;
      _openOrderIsQueued = result.queued;

      if (!mounted) return;
      _toast(result.queued
          ? 'Order queued — it will reach the kitchen when the connection returns.'
          : 'Order sent to the kitchen.');
      // A new ticket changes the active-orders rail.
      ref.invalidate(activeOrdersProvider);
    } on ApiException catch (e) {
      _toast(e.message, isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  // ── Settle ─────────────────────────────────────────────────────────────────

  Future<void> _openSettleSheet() async {
    if (_busy) return;
    final cart = ref.read(cartProvider);
    if (cart.isEmpty) {
      _toast('Add at least one item.');
      return;
    }
    // Settling a dine-in bill with no table would 400 server-side, and the
    // cashier would learn that after taking the money.
    final blocked = cart.blockedReason;
    if (blocked != null) {
      _toast(blocked);
      return;
    }

    await showDialog<void>(
      context: context,
      builder: (dialogContext) => DesktopSettleDialog(
        total: cart.grandTotal,
        isOnline: ref.read(connectivityStateProvider),
        customer: cart.customer,
        tableName: cart.tableName,
        busy: _busy,
        onSettle: (method) {
          Navigator.of(dialogContext).pop();
          _settle(method);
        },
      ),
    );
  }

  /// Settles the bill, then prints.
  ///
  /// ORDER OF OPERATIONS — do not reorder:
  ///   1. Ensure the order exists (create it if the cashier skipped "send").
  ///   2. Settle. This is the point the customer's money is committed, either
  ///      to the server or to the durable outbox.
  ///   3. Clear the cart.
  ///   4. Print — LAST, and its failure is reported but never propagated.
  ///
  /// Printing before settling would let a successful print imply a sale that
  /// was never recorded. Letting a print failure throw past step 2 would let a
  /// paper jam void a payment that has already been taken. Both are worse than
  /// an unprinted receipt, which a cashier can simply reprint.
  Future<void> _settle(PaymentMethod method) async {
    setState(() => _busy = true);
    final cart = ref.read(cartProvider);

    try {
      // 1. The cashier may settle without sending to the kitchen first
      // (takeaway, a counter sale). Create the order so there is something to
      // settle against.
      if (_openOrderId == null) {
        final created = await ref.read(billingServiceProvider).createOrder(cart);
        _openOrderId = created.orderId;
        _openOrderIsQueued = created.queued;
      }

      // 2. Money is committed here.
      final settled = await ref.read(billingServiceProvider).settle(
            orderId: _openOrderId!,
            method: method,
            customerPhone: cart.customer?.phone,
            orderIsQueued: _openOrderIsQueued,
          );

      // 3. The sale is safe; release the cart so the next customer can be served
      // even if everything after this point fails.
      final settledCart = cart;
      _updateCart(const Cart());
      _openOrderId = null;
      _openOrderIsQueued = false;
      // The settled ticket is no longer active.
      ref.invalidate(activeOrdersProvider);

      if (!mounted) return;
      _announceSettlement(settled);

      // 4. Print last. A failure here is a message, never an exception.
      final printResult = await _printReceipt(
        settled: settled,
        cart: settledCart,
        method: method,
      );
      if (!mounted) return;
      if (!printResult.ok || printResult.partial) {
        _toast(
          printResult.message ??
              'The bill was saved but did not print. Use reprint.',
          isError: !printResult.ok,
        );
      }
    } on ApiException catch (e) {
      // A non-retryable rejection means the sale did NOT happen. Say so plainly:
      // the cashier must not hand over food believing it was settled.
      _toast('Not settled: ${e.message}', isError: true);
    } catch (e) {
      _toast('Not settled: $e', isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _announceSettlement(SettleResult settled) {
    final parts = <String>['Bill ${settled.billNumber}'];
    if (settled.queued) parts.add('queued for sync');
    if (settled.warning != null) parts.add(settled.warning!);
    _toast(parts.join(' — '));
  }

  /// Builds the receipt and sends it to the printer.
  ///
  /// Online, the canonical invoice comes from the server so the printed figures
  /// match the database exactly. Offline, it is built locally with the same
  /// [Money] helpers — and the locally minted bill number is accepted verbatim
  /// on sync, so paper and database still agree.
  Future<PrintResult> _printReceipt({
    required SettleResult settled,
    required Cart cart,
    required PaymentMethod method,
  }) async {
    final printer = ref.read(receiptPrinterProvider);
    // Cash is the only method that should pulse the drawer.
    final openDrawer = method == PaymentMethod.cash;

    final serverOrder = settled.order;
    if (serverOrder != null) {
      try {
        final payload =
            await ref.read(orderServiceProvider).printPayload(serverOrder.id);
        return printer.printInvoice(
          ReceiptDocument.fromJson(payload),
          openDrawer: openDrawer,
        );
      } catch (_) {
        // Fall through to the local render rather than skip the receipt.
      }
    }

    final settings = ref.read(cafeSettingsProvider).valueOrNull;
    if (settings == null) {
      return PrintResult.failure(
        message: 'Bill ${settled.billNumber} saved, but cafe settings have '
            'never synced, so no compliant invoice can be produced. Connect '
            'once and reprint.',
      );
    }

    return printer.printInvoice(
      ReceiptDocument.offline(
        billNumber: settled.billNumber,
        issuedAt: DateTime.now(),
        settings: settings,
        order: ReceiptOrderInfo(
          id: serverOrder?.id ?? settled.billNumber,
          orderType: cart.orderType.wire,
          paymentStatus: PaymentStatus.paid.wire,
          tableName: cart.tableName,
          customerName: cart.customer?.name,
          customerPhone: cart.customer?.phone,
          paymentMethod: method.wire,
        ),
        lines: _linesFrom(cart),
        discount: cart.discountAmount,
      ),
      openDrawer: openDrawer,
    );
  }

  List<ReceiptLine> _linesFrom(Cart cart) {
    var sn = 1;
    return [
      for (final line in cart.lines)
        ReceiptLine(
          sn: sn++,
          nameEn: line.item.nameEn,
          nameNe: line.item.nameNe.isEmpty ? null : line.item.nameNe,
          quantity: line.quantity,
          // The true unit price, unrounded: rounding a rate breaks the invariant
          // that the lines sum to the grand total, which is an audit problem on
          // a tax invoice.
          unitPrice: line.unitPrice,
          lineTotal: line.lineTotal,
          specialInstructions: line.instructions,
        ),
    ];
  }

  void _toast(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? context.swad.crimson : null,
        duration: Duration(seconds: isError ? 6 : 3),
      ),
    );
  }
}
