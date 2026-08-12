import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';

/// Renders a currency amount.
///
/// Takes a [Decimal], never a double — the whole point of the money layer is
/// that a value never round-trips through binary floating point on its way to a
/// screen or a receipt. Always shows two decimals so a column of prices aligns.
class MoneyText extends StatelessWidget {
  const MoneyText(
    this.amount, {
    super.key,
    this.currency = 'Rs',
    this.style,
    this.emphasise = false,
    this.showCurrency = true,
  });

  final Decimal amount;
  final String currency;
  final TextStyle? style;

  /// Larger and bolder — for a grand total.
  final bool emphasise;
  final bool showCurrency;

  @override
  Widget build(BuildContext context) {
    final text = showCurrency
        ? '$currency ${Money.format(amount)}'
        : Money.format(amount);

    // Money is set in the display face with tabular figures — see SwadType.money.
    // Building the base style there rather than here means every amount in both
    // apps shares one treatment, and a caller's `style` can still override size,
    // colour or weight on top.
    final size = style?.fontSize ?? (emphasise ? SwadType.moneyMedium : SwadType.body);
    final weight = emphasise ? FontWeight.w700 : (style?.fontWeight ?? FontWeight.w600);

    return Text(
      text,
      style: SwadType.money(
        size: size,
        color: style?.color ?? context.swad.ink,
        weight: weight,
      ).merge(
        // Anything the caller set that is not size/weight/colour survives:
        // decoration (a struck-through list price), height, and so on.
        style?.copyWith(
          fontSize: size,
          fontWeight: weight,
          color: style?.color ?? context.swad.ink,
        ),
      ),
    );
  }
}

/// A status chip for an order, table, or payment state.
///
/// Colour is derived from meaning, not passed in, so the same status always
/// looks the same everywhere in both apps.
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.label, required this.tone})
      : _orderStatus = null,
        _tableStatus = null,
        _paymentStatus = null;

  const StatusPill.orderStatus(OrderStatus status, {super.key})
      : label = null,
        tone = null,
        _orderStatus = status,
        _tableStatus = null,
        _paymentStatus = null;

  const StatusPill.tableStatus(TableStatus status, {super.key})
      : label = null,
        tone = null,
        _orderStatus = null,
        _tableStatus = status,
        _paymentStatus = null;

  const StatusPill.paymentStatus(PaymentStatus status, {super.key})
      : label = null,
        tone = null,
        _orderStatus = null,
        _tableStatus = null,
        _paymentStatus = status;

  final String? label;
  final StatusTone? tone;
  final OrderStatus? _orderStatus;
  final TableStatus? _tableStatus;
  final PaymentStatus? _paymentStatus;

  @override
  Widget build(BuildContext context) {
    final resolved = _resolve();
    // Tone → colour lives in the theme (SwadColors.toneOf) so a pill, a banner
    // and a KPI tile cannot drift into expressing the same state differently.
    final tone = context.swad.toneOf(resolved.tone);

    return Container(
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.md, vertical: SwadSpacing.xs),
      decoration: BoxDecoration(
        color: tone.bg,
        borderRadius: BorderRadius.circular(SwadRadius.pill),
      ),
      child: Text(
        resolved.label,
        style: TextStyle(
          color: tone.fg,
          fontSize: SwadType.overline,
          fontWeight: FontWeight.bold,
          // Matches the web's .badge-pill: uppercase micro text is unreadable
          // without tracking.
          letterSpacing: 0.5,
        ),
      ),
    );
  }

  ({String label, StatusTone tone}) _resolve() {
    if (label != null) {
      return (label: label!, tone: tone ?? StatusTone.neutral);
    }
    if (_orderStatus != null) {
      return switch (_orderStatus) {
        OrderStatus.pending => (label: 'PENDING', tone: StatusTone.warning),
        OrderStatus.confirmed => (label: 'CONFIRMED', tone: StatusTone.info),
        OrderStatus.preparing => (label: 'PREPARING', tone: StatusTone.warning),
        OrderStatus.ready => (label: 'READY', tone: StatusTone.success),
        OrderStatus.served => (label: 'SERVED', tone: StatusTone.info),
        OrderStatus.billed => (label: 'BILLED', tone: StatusTone.info),
        OrderStatus.completed => (label: 'COMPLETED', tone: StatusTone.success),
        OrderStatus.cancelled => (label: 'CANCELLED', tone: StatusTone.danger),
        _ => (label: 'UNKNOWN', tone: StatusTone.neutral),
      };
    }
    if (_tableStatus != null) {
      return switch (_tableStatus) {
        TableStatus.available => (label: 'FREE', tone: StatusTone.success),
        TableStatus.occupied => (label: 'OCCUPIED', tone: StatusTone.warning),
        TableStatus.reserved => (label: 'RESERVED', tone: StatusTone.info),
        TableStatus.cleaning => (label: 'CLEANING', tone: StatusTone.neutral),
        _ => (label: 'UNKNOWN', tone: StatusTone.neutral),
      };
    }
    if (_paymentStatus != null) {
      return switch (_paymentStatus) {
        PaymentStatus.paid => (label: 'PAID', tone: StatusTone.success),
        PaymentStatus.unpaid => (label: 'UNPAID', tone: StatusTone.danger),
        PaymentStatus.partial => (label: 'PARTIAL', tone: StatusTone.warning),
        _ => (label: 'UNKNOWN', tone: StatusTone.neutral),
      };
    }
    return (label: '', tone: StatusTone.neutral);
  }
}

// StatusTone is declared in the theme layer (swad_theme.dart) alongside
// SwadColors.toneOf, which resolves it to colours. It is re-exported through
// swadlink_ui.dart, so callers see it exactly as before.

/// A quantity stepper sized for a POS.
///
/// Buttons are deliberately large: this is tapped constantly during a rush, and
/// a mis-tap costs a wrong order.
class QtyStepper extends StatelessWidget {
  const QtyStepper({
    super.key,
    required this.quantity,
    required this.onChanged,
    this.min = 0,
    this.max = 99,
  });

  final int quantity;
  final ValueChanged<int> onChanged;
  final int min;
  final int max;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _button(
          context,
          icon: Icons.remove,
          // Disabled rather than hidden at the floor, so the control does not
          // change size as the quantity changes.
          onTap: quantity > min ? () => onChanged(quantity - 1) : null,
        ),
        Container(
          constraints: const BoxConstraints(minWidth: 44),
          alignment: Alignment.center,
          child: Text(
            '$quantity',
            style: TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 16,
              color: c.ink,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ),
        _button(
          context,
          icon: Icons.add,
          onTap: quantity < max ? () => onChanged(quantity + 1) : null,
        ),
      ],
    );
  }

  Widget _button(BuildContext context,
      {required IconData icon, VoidCallback? onTap}) {
    final c = context.swad;
    final enabled = onTap != null;
    return Semantics(
      button: true,
      enabled: enabled,
      label: icon == Icons.add ? 'Increase quantity' : 'Decrease quantity',
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(SwadRadius.md),
        child: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            border: Border.all(color: enabled ? c.border : c.border.withValues(alpha: 0.4)),
            borderRadius: BorderRadius.circular(SwadRadius.md),
            color: enabled ? c.paper : c.paperDark,
          ),
          child: Icon(icon, size: 18, color: enabled ? c.ink : c.inkSoft),
        ),
      ),
    );
  }
}

/// Connection and offline-queue indicator.
///
/// Persistent and deliberately hard to miss. A billing station that has silently
/// lost its connection looks identical to one that is simply quiet — and a queue
/// growing unnoticed is how a cafe loses a day of revenue.
class ConnectionBanner extends StatelessWidget {
  const ConnectionBanner({
    super.key,
    required this.isOnline,
    this.queuedCount = 0,
    this.isSyncing = false,
  });

  final bool isOnline;
  final int queuedCount;
  final bool isSyncing;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    // Online with nothing pending is the normal state and needs no banner —
    // a permanent green bar trains people to ignore the space.
    if (isOnline && queuedCount == 0 && !isSyncing) {
      return const SizedBox.shrink();
    }

    final (bg, fg, icon, message) = switch ((isOnline, isSyncing, queuedCount)) {
      (false, _, 0) => (
          c.crimsonLight,
          c.crimson,
          Icons.cloud_off,
          'Offline — bills will sync when the connection returns',
        ),
      (false, _, final n) => (
          c.crimsonLight,
          c.crimson,
          Icons.cloud_off,
          'Offline — $n ${n == 1 ? 'bill' : 'bills'} waiting to sync',
        ),
      (true, true, final n) => (
          c.turmericLight,
          c.turmeric,
          Icons.sync,
          n > 0 ? 'Syncing $n ${n == 1 ? 'bill' : 'bills'}…' : 'Syncing…',
        ),
      (true, false, final n) => (
          c.turmericLight,
          c.turmeric,
          Icons.cloud_queue,
          '$n ${n == 1 ? 'bill' : 'bills'} waiting to sync',
        ),
    };

    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(
            horizontal: SwadSpacing.lg, vertical: SwadSpacing.sm),
        color: bg,
        child: Row(
          children: [
            Icon(icon, size: 16, color: fg),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
              child: Text(
                message,
                style: TextStyle(
                    color: fg, fontSize: 12, fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// A menu item tile for the POS grid.
class MenuItemTile extends StatelessWidget {
  const MenuItemTile({
    super.key,
    required this.item,
    required this.onTap,
    this.quantityInCart = 0,
  });

  final MenuItem item;
  final VoidCallback onTap;
  final int quantityInCart;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final unavailable = !item.isAvailable;

    return Opacity(
      opacity: unavailable ? 0.5 : 1,
      child: Material(
        color: quantityInCart > 0 ? c.saffronLight : c.paper,
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        child: InkWell(
          // Tapping an unavailable item must do nothing — the kitchen cannot
          // make it, and letting it into a cart guarantees a refund later.
          onTap: unavailable ? null : onTap,
          borderRadius: BorderRadius.circular(SwadRadius.lg),
          child: Container(
            padding: const EdgeInsets.all(SwadSpacing.md),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(SwadRadius.lg),
              border: Border.all(
                color: quantityInCart > 0 ? c.saffron : c.border,
                width: quantityInCart > 0 ? 2 : 1,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        item.nameEn,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 13,
                          color: c.ink,
                        ),
                      ),
                    ),
                    if (quantityInCart > 0)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: c.saffron,
                          borderRadius: BorderRadius.circular(SwadRadius.pill),
                        ),
                        child: Text(
                          '$quantityInCart',
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.bold),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: SwadSpacing.sm),
                // Both prices must survive a narrow tile: the POS grid sizes
                // columns to the viewport, and an overflowing price row is the
                // one thing on this tile a cashier cannot afford to misread.
                Row(
                  children: [
                    Flexible(
                      child: MoneyText(
                        item.effectivePrice,
                        style: TextStyle(fontSize: 14, color: c.saffronDark),
                        emphasise: true,
                      ),
                    ),
                    if (item.isDiscounted) ...[
                      const SizedBox(width: SwadSpacing.xs),
                      // The struck-through list price is what makes a special
                      // legible as a discount rather than just a lower number.
                      Flexible(
                        child: Text(
                          Money.format(item.price),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 11,
                            color: c.inkSoft,
                            decoration: TextDecoration.lineThrough,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
                if (unavailable)
                  const Padding(
                    padding: EdgeInsets.only(top: SwadSpacing.xs),
                    child: StatusPill(
                        label: 'UNAVAILABLE', tone: StatusTone.danger),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
