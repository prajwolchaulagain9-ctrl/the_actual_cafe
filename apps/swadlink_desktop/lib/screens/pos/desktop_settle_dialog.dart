import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// The till's settle dialog.
///
/// A desktop dialog rather than the shared [SettleSheet] bottom sheet, which
/// stays as-is for the waiter handset. The differences are what a till needs and
/// a phone does not:
///
///   * **Cash tendered and change.** A cashier counting notes out of a drawer
///     does this arithmetic on every cash sale, and getting it wrong costs real
///     money. It was absent, so they were doing it in their head.
///   * **Keyboard operation.** 1–6 pick a method, Enter charges, Esc cancels.
///
/// Every guard from the shared sheet is preserved verbatim: khata needs a named
/// customer, khata respects the credit limit, and the offline khata warning is
/// non-blocking. Those mirror server-side refusals and must not soften.
class DesktopSettleDialog extends StatefulWidget {
  const DesktopSettleDialog({
    super.key,
    required this.total,
    required this.onSettle,
    this.isOnline = true,
    this.customer,
    this.tableName,
    this.busy = false,
  });

  final Decimal total;
  final void Function(PaymentMethod method) onSettle;
  final bool isOnline;
  final Customer? customer;
  final String? tableName;
  final bool busy;

  /// Methods in the order a Nepali cafe uses them, each with the digit that
  /// selects it. Same order and set as the shared sheet.
  static const methods = [
    (PaymentMethod.cash, 'Cash', Icons.payments_rounded, '1'),
    (PaymentMethod.esewa, 'eSewa', Icons.phone_android_rounded, '2'),
    (PaymentMethod.khalti, 'Khalti', Icons.account_balance_wallet_rounded, '3'),
    (PaymentMethod.card, 'Card', Icons.credit_card_rounded, '4'),
    (PaymentMethod.bank, 'Bank', Icons.account_balance_rounded, '5'),
    (PaymentMethod.khata, 'Khata', Icons.menu_book_rounded, '6'),
  ];

  /// Notes and coins in circulation, for the quick-tender buttons.
  static final denominations = [
    Decimal.fromInt(50),
    Decimal.fromInt(100),
    Decimal.fromInt(500),
    Decimal.fromInt(1000),
  ];

  @override
  State<DesktopSettleDialog> createState() => _DesktopSettleDialogState();
}

class _DesktopSettleDialogState extends State<DesktopSettleDialog> {
  PaymentMethod? _selected;
  final _tendered = TextEditingController();
  final _tenderedFocus = FocusNode();

  @override
  void dispose() {
    _tendered.dispose();
    _tenderedFocus.dispose();
    super.dispose();
  }

  void _select(PaymentMethod method) {
    if (widget.busy) return;
    setState(() => _selected = method);
    // Cash is the only method that needs a figure typed, so jump the caret there
    // rather than making the cashier reach for the mouse.
    if (method == PaymentMethod.cash) {
      _tenderedFocus.requestFocus();
    }
  }

  bool get _isCash => _selected == PaymentMethod.cash;

  /// What the customer handed over, or null if nothing usable is typed yet.
  Decimal? get _tenderedAmount {
    final raw = _tendered.text.trim();
    if (raw.isEmpty) return null;
    return Decimal.tryParse(raw);
  }

  /// Change owed. Null when it cannot be computed, negative when short.
  Decimal? get _change {
    final given = _tenderedAmount;
    if (given == null) return null;
    return given - widget.total;
  }

  /// True when cash was tendered but does not cover the bill.
  ///
  /// A warning, never a block: a cashier may be settling a bill the customer is
  /// part-paying, and the till must not argue with the person holding the money.
  bool get _shortPayment {
    final change = _change;
    return _isCash && change != null && change < Decimal.zero;
  }

  /// Khata charges a named customer's running tab, so it needs one.
  /// Mirrors the server's `KHATA_CUSTOMER_REQUIRED` guard — better to say so
  /// here than to let the cashier hand over food and then get a 400.
  bool get _khataNeedsCustomer =>
      _selected == PaymentMethod.khata && widget.customer == null;

  /// Whether this khata charge would push the customer over their credit limit.
  ///
  /// Mirrors the server's `KHATA_LIMIT_EXCEEDED` guard. Same reasoning as the
  /// customer check: refuse before the food leaves the counter, not after.
  ///
  /// A null limit means none is configured and this is always false — see
  /// [Customer.khataChargeWouldExceedLimit].
  bool get _khataOverLimit =>
      _selected == PaymentMethod.khata &&
      (widget.customer?.khataChargeWouldExceedLimit(widget.total) ?? false);

  bool get _khataBlocked => _khataNeedsCustomer || _khataOverLimit;

  bool get _canCharge =>
      _selected != null && !widget.busy && !_khataBlocked;

  /// Explains the credit-limit refusal in the terms a cashier needs: how much
  /// room is left, so they know whether a part-payment would clear it.
  String get _overLimitMessage {
    final customer = widget.customer!;
    final available = customer.khataCreditAvailable ?? Decimal.zero;
    final limit = customer.khataCreditLimit ?? Decimal.zero;
    return '${customer.displayName} owes '
        '${Money.format(customer.khataBalance)} of a '
        '${Money.format(limit)} khata limit. '
        '${available == Decimal.zero ? 'No credit left' : 'Only ${Money.format(available)} left'} '
        '— take another payment method, or collect on the balance first.';
  }

  void _charge() {
    if (!_canCharge) return;
    widget.onSettle(_selected!);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return CallbackShortcuts(
      bindings: {
        // Digit shortcuts, so a busy cashier never has to aim at a button.
        for (final (method, _, _, digit) in DesktopSettleDialog.methods)
          SingleActivator(_digitKey(digit)): () => _select(method),
        const SingleActivator(LogicalKeyboardKey.enter): _charge,
        const SingleActivator(LogicalKeyboardKey.numpadEnter): _charge,
      },
      child: Focus(
        autofocus: true,
        child: Dialog(
          backgroundColor: c.paper,
          child: SizedBox(
            width: 520,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(SwadSpacing.xl),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _amountDue(context),
                  const SizedBox(height: SwadSpacing.xl),
                  const SwadSectionHeader(label: 'Payment method'),
                  const SizedBox(height: SwadSpacing.sm),
                  _methodGrid(context),

                  // Cash is the only method with arithmetic attached.
                  if (_isCash) ...[
                    const SizedBox(height: SwadSpacing.lg),
                    _cashPanel(context),
                  ],

                  ..._notices(context),

                  const SizedBox(height: SwadSpacing.xl),
                  _actions(context),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  LogicalKeyboardKey _digitKey(String digit) => switch (digit) {
        '1' => LogicalKeyboardKey.digit1,
        '2' => LogicalKeyboardKey.digit2,
        '3' => LogicalKeyboardKey.digit3,
        '4' => LogicalKeyboardKey.digit4,
        '5' => LogicalKeyboardKey.digit5,
        _ => LogicalKeyboardKey.digit6,
      };

  Widget _amountDue(BuildContext context) {
    final c = context.swad;
    final who = [
      if (widget.tableName != null) widget.tableName!,
      if (widget.customer != null) widget.customer!.displayName,
    ].join(' · ');

    return Column(
      children: [
        Text(
          'AMOUNT DUE',
          style: TextStyle(
            fontSize: SwadType.overline,
            fontWeight: FontWeight.w700,
            letterSpacing: 1.4,
            color: c.inkSoft,
          ),
        ),
        const SizedBox(height: SwadSpacing.xs),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Text(
              'Rs ',
              style: TextStyle(
                fontSize: SwadType.subtitle,
                fontWeight: FontWeight.w600,
                color: c.saffronDark.withValues(alpha: 0.7),
              ),
            ),
            Text(
              Money.format(widget.total),
              style: SwadType.money(
                size: SwadType.moneyHero,
                color: c.saffronDark,
              ),
            ),
          ],
        ),
        if (who.isNotEmpty) ...[
          const SizedBox(height: 2),
          Text(
            who,
            style: TextStyle(fontSize: SwadType.caption, color: c.inkSoft),
          ),
        ],
      ],
    );
  }

  Widget _methodGrid(BuildContext context) => GridView.count(
        crossAxisCount: 3,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        crossAxisSpacing: SwadSpacing.sm,
        mainAxisSpacing: SwadSpacing.sm,
        childAspectRatio: 1.9,
        children: [
          for (final (method, label, icon, digit) in DesktopSettleDialog.methods)
            _MethodButton(
              key: ValueKey('settle-method-${method.wire}'),
              label: label,
              icon: icon,
              digit: digit,
              selected: _selected == method,
              enabled: !widget.busy,
              onTap: () => _select(method),
            ),
        ],
      );

  /// Cash tendered, change owed, and quick-tender buttons.
  ///
  /// The change figure is the point of this panel. It is rendered as large as
  /// the amount due because a cashier reads it while counting notes back.
  Widget _cashPanel(BuildContext context) {
    final c = context.swad;
    final change = _change;
    final short = _shortPayment;

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        color: c.paperDark,
        borderRadius: BorderRadius.circular(SwadRadius.md),
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: TextField(
                  key: const ValueKey('settle-tendered'),
                  controller: _tendered,
                  focusNode: _tenderedFocus,
                  enabled: !widget.busy,
                  keyboardType: const TextInputType.numberWithOptions(
                      decimal: true),
                  inputFormatters: [
                    // Digits and at most one decimal point: a stray letter would
                    // silently make the change figure disappear.
                    FilteringTextInputFormatter.allow(RegExp(r'[0-9.]')),
                  ],
                  onChanged: (_) => setState(() {}),
                  onSubmitted: (_) => _charge(),
                  decoration: const InputDecoration(
                    labelText: 'Cash received',
                    prefixText: 'Rs ',
                    isDense: true,
                  ),
                ),
              ),
              const SizedBox(width: SwadSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      short ? 'STILL OWED' : 'CHANGE',
                      style: TextStyle(
                        fontSize: SwadType.micro,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1,
                        color: short ? c.crimson : c.inkSoft,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      change == null
                          ? '—'
                          // abs() so a short payment reads as a positive amount
                          // still owed rather than a confusing negative change.
                          : Money.format(short ? -change : change),
                      key: const ValueKey('settle-change'),
                      style: SwadType.money(
                        size: SwadType.moneyLarge,
                        color: change == null
                            ? c.inkSoft
                            : (short ? c.crimson : c.forest),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: SwadSpacing.sm),
          Row(
            children: [
              _QuickTender(
                label: 'Exact',
                onTap: widget.busy
                    ? null
                    : () => _setTendered(widget.total),
              ),
              const SizedBox(width: SwadSpacing.xs + 2),
              for (final note in DesktopSettleDialog.denominations)
                if (note >= widget.total) ...[
                  _QuickTender(
                    label: Money.format(note).replaceAll('.00', ''),
                    onTap: widget.busy ? null : () => _setTendered(note),
                  ),
                  const SizedBox(width: SwadSpacing.xs + 2),
                ],
            ],
          ),
        ],
      ),
    );
  }

  void _setTendered(Decimal amount) {
    _tendered.text = Money.format(amount);
    setState(() {});
  }

  List<Widget> _notices(BuildContext context) {
    final warning = _selected == null
        ? null
        : (widget.isOnline
            ? null
            : OfflinePaymentPolicy.warningFor(_selected!));

    return [
      if (warning != null) ...[
        const SizedBox(height: SwadSpacing.lg),
        SwadNotice(
          key: const ValueKey('settle-offline-warning'),
          message: warning,
          tone: StatusTone.warning,
        ),
      ],
      if (_khataNeedsCustomer) ...[
        const SizedBox(height: SwadSpacing.lg),
        const SwadNotice(
          key: ValueKey('settle-khata-blocked'),
          message: 'Select a customer before settling on khata.',
          tone: StatusTone.danger,
        ),
      ],
      if (_khataOverLimit) ...[
        const SizedBox(height: SwadSpacing.lg),
        SwadNotice(
          key: const ValueKey('settle-khata-over-limit'),
          message: _overLimitMessage,
          tone: StatusTone.danger,
        ),
      ],
      // A khata charge that fits the limit but is close to it. Not a refusal —
      // the cashier just gets to see the tab filling up while the customer is
      // still standing there.
      if (_selected == PaymentMethod.khata &&
          !_khataBlocked &&
          widget.customer?.khataCreditAvailable != null) ...[
        const SizedBox(height: SwadSpacing.lg),
        SwadNotice(
          key: const ValueKey('settle-khata-remaining'),
          message: 'Khata after this bill: '
              '${Money.format(widget.customer!.khataBalance + widget.total)} '
              'of ${Money.format(widget.customer!.khataCreditLimit!)}.',
          tone: StatusTone.neutral,
        ),
      ],
      if (_shortPayment) ...[
        const SizedBox(height: SwadSpacing.lg),
        SwadNotice(
          key: const ValueKey('settle-short-payment'),
          message: 'Cash received is less than the bill. Charging anyway will '
              'record the bill as fully paid — take the rest first, or settle '
              'by another method.',
          tone: StatusTone.warning,
        ),
      ],
    ];
  }

  Widget _actions(BuildContext context) => Row(
        children: [
          Expanded(
            child: SizedBox(
              height: SwadSizing.posButtonHeight,
              child: OutlinedButton(
                key: const ValueKey('settle-cancel'),
                onPressed:
                    widget.busy ? null : () => Navigator.of(context).pop(),
                child: const Text('Cancel'),
              ),
            ),
          ),
          const SizedBox(width: SwadSpacing.md),
          Expanded(
            flex: 2,
            child: SizedBox(
              height: SwadSizing.posButtonHeight,
              child: FilledButton(
                key: const ValueKey('settle-confirm'),
                onPressed: _canCharge ? _charge : null,
                child: widget.busy
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: Colors.white),
                      )
                    : Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          // Flexible, because a five-figure bill plus the key
                          // hint overflows this button otherwise — and the
                          // amount is the part that must stay readable.
                          Flexible(
                            child: Text(
                              'Charge ${Money.format(widget.total)}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const SizedBox(width: SwadSpacing.sm),
                          const SwadKeyHint(['Enter']),
                        ],
                      ),
              ),
            ),
          ),
        ],
      );
}

/// One payment method, with the digit that selects it.
class _MethodButton extends StatefulWidget {
  const _MethodButton({
    super.key,
    required this.label,
    required this.icon,
    required this.digit,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final String digit;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  State<_MethodButton> createState() => _MethodButtonState();
}

class _MethodButtonState extends State<_MethodButton> {
  var _hovered = false;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final selected = widget.selected;
    final fg = selected ? c.saffronDark : c.ink;

    return Semantics(
      button: true,
      selected: selected,
      enabled: widget.enabled,
      label: '${widget.label}, shortcut ${widget.digit}',
      child: MouseRegion(
        cursor: widget.enabled
            ? SystemMouseCursors.click
            : SystemMouseCursors.forbidden,
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: GestureDetector(
          onTap: widget.enabled ? widget.onTap : null,
          child: AnimatedContainer(
            duration: context.motion(SwadMotion.fast),
            curve: SwadMotion.standard,
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.sm, vertical: SwadSpacing.sm),
            decoration: BoxDecoration(
              color: selected
                  ? c.saffronLight
                  : (_hovered ? c.paperDark : c.paper),
              borderRadius: BorderRadius.circular(SwadRadius.md),
              border: Border.all(
                color: selected
                    ? c.saffron
                    : (_hovered ? c.borderStrong : c.border),
                width: selected ? 2 : 1,
              ),
            ),
            child: Row(
              children: [
                Icon(widget.icon, size: 18, color: fg),
                const SizedBox(width: SwadSpacing.sm),
                Expanded(
                  child: Text(
                    widget.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: SwadType.bodySmall,
                      fontWeight: FontWeight.w700,
                      color: fg,
                    ),
                  ),
                ),
                SwadKeyHint([widget.digit], muted: !selected),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A one-tap tender amount.
class _QuickTender extends StatelessWidget {
  const _QuickTender({required this.label, required this.onTap});

  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(SwadRadius.sm),
      child: Container(
        padding: const EdgeInsets.symmetric(
            horizontal: SwadSpacing.md, vertical: SwadSpacing.sm - 2),
        decoration: BoxDecoration(
          color: c.paper,
          borderRadius: BorderRadius.circular(SwadRadius.sm),
          border: Border.all(color: c.borderStrong),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: SwadType.caption,
            fontWeight: FontWeight.w700,
            color: c.ink,
            fontFeatures: SwadType.tabular,
          ),
        ),
      ),
    );
  }
}
