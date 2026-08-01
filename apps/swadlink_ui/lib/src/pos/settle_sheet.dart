import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';
import '../widgets/widgets.dart';

/// Payment method picker shown when settling a bill.
///
/// Every method is available offline — staff carry mobile data, customers
/// complete wallet and bank payments on their own phones, and the backend
/// contacts no payment gateway. Khata gets a non-blocking warning because the
/// balance shown may be stale, not because the charge is unsafe.
class SettleSheet extends StatefulWidget {
  const SettleSheet({
    super.key,
    required this.total,
    required this.onSettle,
    this.isOnline = true,
    this.customer,
    this.busy = false,
  });

  final Decimal total;
  final void Function(PaymentMethod method) onSettle;
  final bool isOnline;
  final Customer? customer;
  final bool busy;

  /// Methods in the order a Nepali cafe uses them.
  static const methods = [
    (PaymentMethod.cash, 'Cash', Icons.payments),
    (PaymentMethod.esewa, 'eSewa', Icons.phone_android),
    (PaymentMethod.khalti, 'Khalti', Icons.account_balance_wallet),
    (PaymentMethod.card, 'Card', Icons.credit_card),
    (PaymentMethod.bank, 'Bank', Icons.account_balance),
    (PaymentMethod.khata, 'Khata', Icons.menu_book),
  ];

  @override
  State<SettleSheet> createState() => _SettleSheetState();
}

class _SettleSheetState extends State<SettleSheet> {
  PaymentMethod? _selected;

  /// Khata charges a named customer's running tab, so it needs one.
  /// Mirrors the server's `KHATA_CUSTOMER_REQUIRED` guard — better to say so
  /// here than to let the cashier hand over food and then get a 400.
  bool get _khataBlocked =>
      _selected == PaymentMethod.khata && widget.customer == null;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final warning = _selected == null
        ? null
        : (widget.isOnline
            ? null
            : OfflinePaymentPolicy.warningFor(_selected!));

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.xl),
      decoration: BoxDecoration(
        color: c.paper,
        borderRadius: const BorderRadius.vertical(
            top: Radius.circular(SwadRadius.xxl)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: Column(
              children: [
                Text('Amount due',
                    style: TextStyle(fontSize: 12, color: c.inkSoft)),
                const SizedBox(height: SwadSpacing.xs),
                MoneyText(
                  widget.total,
                  emphasise: true,
                  style: TextStyle(fontSize: 32, color: c.saffronDark),
                ),
                if (widget.customer != null)
                  Text(widget.customer!.displayName,
                      style: TextStyle(fontSize: 13, color: c.inkSoft)),
              ],
            ),
          ),
          const SizedBox(height: SwadSpacing.xl),

          Wrap(
            spacing: SwadSpacing.sm,
            runSpacing: SwadSpacing.sm,
            children: [
              for (final (method, label, icon) in SettleSheet.methods)
                _methodButton(context, method, label, icon),
            ],
          ),

          if (warning != null) ...[
            const SizedBox(height: SwadSpacing.lg),
            _notice(context, warning, c.turmeric, c.turmericLight,
                key: const ValueKey('settle-offline-warning')),
          ],

          if (_khataBlocked) ...[
            const SizedBox(height: SwadSpacing.lg),
            _notice(
              context,
              'Select a customer before settling on khata.',
              c.crimson,
              c.crimsonLight,
              key: const ValueKey('settle-khata-blocked'),
            ),
          ],

          const SizedBox(height: SwadSpacing.xl),
          FilledButton(
            key: const ValueKey('settle-confirm'),
            onPressed: (_selected == null || widget.busy || _khataBlocked)
                ? null
                : () => widget.onSettle(_selected!),
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, SwadSizing.posButtonHeight),
            ),
            child: widget.busy
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Text('Charge ${Money.format(widget.total)}'),
          ),
        ],
      ),
    );
  }

  Widget _methodButton(
      BuildContext context, PaymentMethod method, String label, IconData icon) {
    final c = context.swad;
    final selected = _selected == method;
    return SizedBox(
      width: 104,
      child: InkWell(
        key: ValueKey('settle-method-${method.wire}'),
        onTap: widget.busy ? null : () => setState(() => _selected = method),
        borderRadius: BorderRadius.circular(SwadRadius.md),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: SwadSpacing.md),
          decoration: BoxDecoration(
            color: selected ? c.saffronLight : c.paperDark,
            borderRadius: BorderRadius.circular(SwadRadius.md),
            border: Border.all(
                color: selected ? c.saffron : c.border,
                width: selected ? 2 : 1),
          ),
          child: Column(
            children: [
              Icon(icon, size: 20, color: selected ? c.saffronDark : c.inkSoft),
              const SizedBox(height: SwadSpacing.xs),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: selected ? c.saffronDark : c.ink,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _notice(BuildContext context, String message, Color fg, Color bg,
      {Key? key}) =>
      Container(
        key: key,
        padding: const EdgeInsets.all(SwadSpacing.md),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(SwadRadius.md),
        ),
        child: Row(
          children: [
            Icon(Icons.info_outline, size: 16, color: fg),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
              child: Text(message,
                  style: TextStyle(fontSize: 12, color: fg)),
            ),
          ],
        ),
      );
}
