import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';
import '../widgets/primitives.dart';
import '../widgets/widgets.dart';

/// The cart panel: lines, totals, and the actions that commit a sale.
///
/// Split out from [PosScreen] so it can be a right-hand pane on a till and a
/// bottom sheet on a tablet without duplicating the logic.
class CartPanel extends StatelessWidget {
  const CartPanel({
    super.key,
    required this.cart,
    required this.onQuantityChanged,
    required this.onRemove,
    required this.onClear,
    required this.onSubmit,
    this.onSettle,
    this.submitLabel = 'Send to kitchen',
    this.busy = false,
  });

  final Cart cart;
  final void Function(CartLine line, int quantity) onQuantityChanged;
  final void Function(CartLine line) onRemove;
  final VoidCallback onClear;
  final VoidCallback onSubmit;
  final VoidCallback? onSettle;
  final String submitLabel;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return Container(
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(left: BorderSide(color: c.border)),
      ),
      child: Column(
        children: [
          _header(context),
          Expanded(
            child: cart.isEmpty
                ? _empty(context)
                : ListView.separated(
                    padding: const EdgeInsets.all(SwadSpacing.md),
                    itemCount: cart.lines.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(height: SwadSpacing.sm),
                    itemBuilder: (_, i) => _line(context, cart.lines[i]),
                  ),
          ),
          _totals(context),
        ],
      ),
    );
  }

  Widget _header(BuildContext context) {
    final c = context.swad;
    return Container(
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.lg, vertical: SwadSpacing.md),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      cart.orderType == OrderType.dineIn
                          ? Icons.table_restaurant_rounded
                          : Icons.shopping_bag_outlined,
                      size: 15,
                      color: c.inkSoft,
                    ),
                    const SizedBox(width: SwadSpacing.sm - 2),
                    Flexible(
                      child: Text(
                        cart.orderType == OrderType.dineIn
                            ? (cart.tableName ?? 'No table')
                            : 'Takeaway',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: SwadType.subtitle + 1,
                          color: c.ink,
                          letterSpacing: -0.2,
                        ),
                      ),
                    ),
                  ],
                ),
                if (cart.customer != null)
                  Padding(
                    padding: const EdgeInsets.only(left: 21),
                    child: Text(
                      cart.customer!.displayName,
                      style: TextStyle(
                          fontSize: SwadType.caption, color: c.inkSoft),
                    ),
                  ),
              ],
            ),
          ),
          if (cart.isNotEmpty)
            TextButton.icon(
              onPressed: busy ? null : onClear,
              icon: Icon(Icons.delete_outline_rounded,
                  size: 15, color: c.crimson),
              label: Text('Clear', style: TextStyle(color: c.crimson)),
              style: TextButton.styleFrom(
                padding:
                    const EdgeInsets.symmetric(horizontal: SwadSpacing.sm),
                minimumSize: const Size(0, 36),
              ),
            ),
        ],
      ),
    );
  }

  Widget _empty(BuildContext context) => const SwadEmptyState(
        icon: Icons.shopping_cart_outlined,
        // Asserted verbatim by pos_screen_test.dart.
        title: 'Tap items to add',
        message: 'Everything you add shows up here.',
        compact: true,
      );

  Widget _line(BuildContext context, CartLine line) {
    final c = context.swad;
    return Container(
      key: ValueKey('cart-line-${line.item.id}-${line.instructions ?? ''}'),
      padding: const EdgeInsets.all(SwadSpacing.sm),
      decoration: BoxDecoration(
        color: c.paperDark,
        borderRadius: BorderRadius.circular(SwadRadius.md),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  line.item.nameEn,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontWeight: FontWeight.bold, fontSize: 13, color: c.ink),
                ),
                if (line.instructions != null && line.instructions!.isNotEmpty)
                  Text(
                    line.instructions!,
                    style: TextStyle(fontSize: 11, color: c.turmeric),
                  ),
                MoneyText(
                  line.unitPrice,
                  showCurrency: false,
                  style: TextStyle(fontSize: 11, color: c.inkSoft),
                ),
              ],
            ),
          ),
          QtyStepper(
            quantity: line.quantity,
            // Zero removes the line, which is how a mis-tap is undone.
            onChanged: (q) =>
                q == 0 ? onRemove(line) : onQuantityChanged(line, q),
          ),
          const SizedBox(width: SwadSpacing.sm),
          SizedBox(
            width: 76,
            child: Align(
              alignment: Alignment.centerRight,
              child: MoneyText(
                line.lineTotal,
                showCurrency: false,
                emphasise: true,
                style: TextStyle(fontSize: 13, color: c.ink),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _totals(BuildContext context) {
    final c = context.swad;
    final blocked = cart.blockedReason;

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.lg),
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(top: BorderSide(color: c.border)),
        boxShadow: SwadShadow.bottomBar,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _totalRow(context, 'Subtotal', cart.subtotal),
          if (cart.discountAmount != null) ...[
            const SizedBox(height: SwadSpacing.xs),
            _totalRow(context, 'Discount', cart.discountAmount!, negative: true),
          ],
          const Divider(height: SwadSpacing.xl),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Total',
                  style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: SwadType.subtitle + 1,
                      color: c.ink)),
              // One Text, not a 'Rs ' + figure pair: the amount has to be
              // selectable and readable as a single string, and pos_screen_test
              // asserts it that way.
              MoneyText(
                cart.grandTotal,
                emphasise: true,
                style: TextStyle(
                  fontSize: SwadType.moneyLarge - 2,
                  color: c.saffronDark,
                ),
              ),
            ],
          ),
          const SizedBox(height: SwadSpacing.md),

          // Tell the cashier *why* they cannot proceed. A greyed-out button
          // with no explanation is the most common POS support call.
          if (blocked != null && cart.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
              child: Text(
                blocked,
                key: const ValueKey('cart-blocked-reason'),
                style: TextStyle(
                  fontSize: SwadType.caption,
                  color: c.crimson,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),

          Row(children: [
              Expanded(
                child: SizedBox(
                  height: SwadSizing.posButtonHeight - 6,
                  child: onSettle == null ? FilledButton(
                    key: const ValueKey('cart-send-to-kitchen'),
                    onPressed: (busy || !cart.canSubmit) ? null : onSubmit,
                    child: busy
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: Colors.white),
                          )
                        : Text(submitLabel),
                  ) : OutlinedButton(key: const ValueKey('cart-send-to-kitchen'), onPressed: (busy || !cart.canSubmit) ? null : onSubmit, child: Text(submitLabel)),
                ),
              ),
              if (onSettle != null) ...[const SizedBox(width: SwadSpacing.sm), Expanded(child: SizedBox(height: SwadSizing.posButtonHeight - 6, child: FilledButton(key: const ValueKey('cart-settle'), onPressed: (busy || !cart.canSubmit) ? null : onSettle, child: const Text('Bill & pay'))))],
            ]),
        ],
      ),
    );
  }

  Widget _totalRow(BuildContext context, String label, Decimal amount,
      {bool negative = false}) {
    final c = context.swad;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: TextStyle(fontSize: 13, color: c.inkSoft)),
        Row(
          children: [
            if (negative)
              Text('-', style: TextStyle(fontSize: 13, color: c.inkSoft)),
            MoneyText(
              amount,
              showCurrency: false,
              style: TextStyle(fontSize: 13, color: c.inkSoft),
            ),
          ],
        ),
      ],
    );
  }
}
