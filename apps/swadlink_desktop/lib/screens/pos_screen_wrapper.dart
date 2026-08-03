import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

/// The till's POS surface.
///
/// Wraps the shared presentational [PosScreen] from swadlink_ui and owns the
/// state, the settle flow and the printing. The order of operations in
/// [_settle] is the most important thing in this file — see the comment there.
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
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }
    if (minter.hasError) {
      return Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(SwadSpacing.xl),
            child: Text(
              'Cannot start billing: the bill-number sequence could not be '
              'read from local storage.\n\n${minter.error}',
              textAlign: TextAlign.center,
              style: TextStyle(color: context.swad.crimson),
            ),
          ),
        ),
      );
    }

    return PosScreen(
      categories: categories.valueOrNull ?? const [],
      items: items.valueOrNull ?? const [],
      cart: cart,
      loading: items.isLoading && items.valueOrNull == null,
      busy: _busy,
      isOnline: ref.watch(connectivityStateProvider),
      queuedCount: ref.watch(outboxPendingCountProvider),
      isSyncing: ref.watch(syncingProvider),
      onCartChanged: (next) => ref.read(cartProvider.notifier).state = next,
      onSubmit: _submit,
      onSettle: _openSettleSheet,
    );
  }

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
    } on ApiException catch (e) {
      _toast(e.message, isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _openSettleSheet() async {
    final cart = ref.read(cartProvider);
    if (cart.isEmpty) {
      _toast('Add at least one item.');
      return;
    }

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) => SettleSheet(
        total: cart.grandTotal,
        isOnline: ref.read(connectivityStateProvider),
        customer: cart.customer,
        busy: _busy,
        onSettle: (method) {
          Navigator.of(sheetContext).pop();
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
      ref.read(cartProvider.notifier).state = const Cart();
      _openOrderId = null;
      _openOrderIsQueued = false;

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
