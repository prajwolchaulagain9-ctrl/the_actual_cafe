import 'package:decimal/decimal.dart';

/// Pricing and tax helpers, ported from `frontend/lib/money.ts`.
///
/// The server is the authority on money: these functions exist so an offline
/// billing station can compute the same figures the server would, and so the
/// desktop app can render a receipt without a round-trip. Any change here must
/// be mirrored in `frontend/lib/money.ts` and vice versa — the golden tests in
/// `test/money_golden_test.dart` assert the two agree.
///
/// Uses [Decimal] rather than `double` throughout. The schema stores
/// `Decimal(10,2)`, and IEEE-754 drifts on exactly the operations billing
/// performs most: percentage discounts, VAT extraction, and split bills.
class Money {
  const Money._();

  static final Decimal _hundred = Decimal.fromInt(100);

  /// Parses a value coming off the wire.
  ///
  /// Prisma serialises `Decimal` columns as strings (to avoid precision loss in
  /// JSON), but hand-written payloads and older routes sometimes send numbers.
  /// Accepting both is why this is a helper and not an inline cast.
  static Decimal parse(Object? value) {
    if (value == null) return Decimal.zero;
    if (value is Decimal) return value;
    if (value is int) return Decimal.fromInt(value);
    if (value is String) {
      final trimmed = value.trim();
      if (trimmed.isEmpty) return Decimal.zero;
      return Decimal.tryParse(trimmed) ?? Decimal.zero;
    }
    if (value is double) {
      // Route through the shortest round-trippable string so 0.1 stays 0.1
      // rather than becoming 0.1000000000000000055511151231257827.
      if (value.isNaN || value.isInfinite) return Decimal.zero;
      return Decimal.parse(value.toString());
    }
    return Decimal.zero;
  }

  /// Rounds to 2 decimal places, half-away-from-zero.
  ///
  /// Matches JavaScript's `Math.round(v * 100) / 100` for positive amounts.
  /// Note JS `Math.round` is half-*up* (toward +infinity), so -0.5 rounds to 0
  /// there but to -1 under half-away-from-zero. Currency in this system is
  /// never negative — discounts are stored as positive amounts and subtracted —
  /// so the distinction cannot arise. Asserted in the golden tests.
  static Decimal round(Decimal value) {
    return value.round(scale: 2);
  }

  /// Extracts the VAT component from a VAT-*inclusive* total.
  ///
  /// Nepali cafe pricing is quoted inclusive of VAT, so the tax is carved out of
  /// the total rather than added on top: `total * rate / (100 + rate)`.
  /// A 0% rate yields 0, which is what keeps cafes below the VAT threshold from
  /// printing a phantom tax line.
  static Decimal vatInclusive(Decimal grandTotal, Decimal vatPercent) {
    if (vatPercent == Decimal.zero) return Decimal.zero;
    final divisor = _hundred + vatPercent;
    if (divisor == Decimal.zero) return Decimal.zero;
    final raw = (grandTotal * vatPercent).toRational() / divisor.toRational();
    return round(raw.toDecimal(scaleOnInfinitePrecision: 10));
  }

  /// The VAT-exclusive base for a VAT-inclusive total.
  ///
  /// Derived by subtraction rather than computed independently, which guarantees
  /// `taxable + vat == grandTotal` exactly. Computing both separately is how
  /// receipts end up off by a paisa.
  static Decimal taxableBase(Decimal grandTotal, Decimal vatPercent) {
    return round(grandTotal) - vatInclusive(grandTotal, vatPercent);
  }

  /// Applies a percentage discount, clamped at zero.
  static Decimal percentageOff(Decimal amount, Decimal percent) {
    final raw = (amount * percent).toRational() / _hundred.toRational();
    final discount = round(raw.toDecimal(scaleOnInfinitePrecision: 10));
    final result = amount - discount;
    return result < Decimal.zero ? Decimal.zero : result;
  }

  /// Splits an amount N ways without losing or inventing paisa.
  ///
  /// Rs 100 split 3 ways is 33.34 + 33.33 + 33.33, not 33.33 x 3 (which loses a
  /// paisa) nor 33.34 x 3 (which invents one). The remainder lands on the
  /// earliest shares, so the sum always equals the original exactly.
  static List<Decimal> split(Decimal amount, int ways) {
    if (ways <= 0) return const [];
    final total = round(amount);
    // Work in integer paisa: the only representation where "share it out with
    // no remainder" is expressible without rounding decisions.
    final totalPaisa = (total * _hundred).round().toBigInt();
    final each = totalPaisa ~/ BigInt.from(ways);
    final remainder = (totalPaisa % BigInt.from(ways)).toInt();

    return List<Decimal>.generate(ways, (i) {
      final paisa = i < remainder ? each + BigInt.one : each;
      return (Decimal.fromBigInt(paisa) / _hundred)
          .toDecimal(scaleOnInfinitePrecision: 2);
    });
  }

  /// The price a customer actually pays for a menu item, accounting for an
  /// active "today's special" discount. Ported from `getEffectivePrice`.
  static Decimal effectivePrice({
    required Decimal price,
    required bool isTodaysSpecial,
    String? discountType,
    Decimal? discountValue,
  }) {
    if (!isTodaysSpecial || discountValue == null ||
        discountValue == Decimal.zero) {
      return price;
    }
    switch (discountType) {
      case 'percentage':
        return percentageOff(price, discountValue);
      case 'flat':
        final result = price - discountValue;
        return result < Decimal.zero ? Decimal.zero : result;
      default:
        return price;
    }
  }

  /// Formats for display: always two decimals, no currency symbol.
  static String format(Decimal value) => round(value).toStringAsFixed(2);
}
