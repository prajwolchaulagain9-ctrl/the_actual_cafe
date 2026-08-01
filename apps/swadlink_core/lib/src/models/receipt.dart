import 'package:decimal/decimal.dart';
import 'package:meta/meta.dart';

import '../money/amount_in_words.dart';
import '../money/money.dart';
import 'json.dart';

/// One printed line on a receipt.
@immutable
class ReceiptLine {
  const ReceiptLine({
    required this.sn,
    required this.nameEn,
    required this.quantity,
    required this.unitPrice,
    required this.lineTotal,
    this.nameNe,
    this.specialInstructions,
  });

  final int sn;
  final String nameEn;
  final int quantity;

  /// The true unit price — never rounded to a display step. Rounding rates
  /// breaks the invariant that lines sum to the grand total, which is an audit
  /// problem on a tax invoice. See the Phase 0.4 fix.
  final Decimal unitPrice;
  final Decimal lineTotal;
  final String? nameNe;
  final String? specialInstructions;

  factory ReceiptLine.fromJson(Map<String, dynamic> json) => ReceiptLine(
        sn: json.intVal('sn'),
        nameEn: json.str('name_en'),
        quantity: json.intVal('quantity'),
        unitPrice: json.money('unit_price'),
        lineTotal: json.money('line_total'),
        nameNe: json.strOrNull('name_ne'),
        specialInstructions: json.strOrNull('special_instructions'),
      );
}

@immutable
class ReceiptTotals {
  const ReceiptTotals({
    required this.gross,
    required this.discount,
    required this.loyaltyDiscount,
    required this.taxable,
    required this.vatPercentage,
    required this.vatAmount,
    required this.grandTotal,
    required this.grandTotalInWords,
  });

  final Decimal gross;
  final Decimal discount;
  final Decimal loyaltyDiscount;
  final Decimal taxable;
  final Decimal vatPercentage;
  final Decimal vatAmount;
  final Decimal grandTotal;
  final String grandTotalInWords;

  /// A cafe below the VAT threshold prints no tax line at all.
  bool get chargesVat => vatPercentage > Decimal.zero;

  /// The invariant a printed invoice must satisfy. Checked in tests and worth
  /// asserting before sending bytes to a printer — a receipt that does not
  /// reconcile is worse than no receipt.
  bool get reconciles =>
      Money.round(taxable + vatAmount) == Money.round(grandTotal);

  factory ReceiptTotals.fromJson(Map<String, dynamic> json) => ReceiptTotals(
        gross: json.money('gross'),
        discount: json.money('discount'),
        loyaltyDiscount: json.money('loyalty_discount'),
        taxable: json.money('taxable'),
        vatPercentage: json.money('vat_percentage'),
        vatAmount: json.money('vat_amount'),
        grandTotal: json.money('grand_total'),
        grandTotalInWords: json.str('grand_total_in_words'),
      );
}

@immutable
class ReceiptCafe {
  const ReceiptCafe({
    required this.name,
    this.nameNe,
    this.address,
    this.phone,
    this.panNumber,
    this.logoUrl,
  });

  final String name;
  final String? nameNe;
  final String? address;
  final String? phone;
  final String? panNumber;
  final String? logoUrl;

  factory ReceiptCafe.fromJson(Map<String, dynamic> json) => ReceiptCafe(
        name: json.str('name'),
        nameNe: json.strOrNull('name_ne'),
        address: json.strOrNull('address'),
        phone: json.strOrNull('phone'),
        panNumber: json.strOrNull('pan_number'),
        logoUrl: json.strOrNull('logo_url'),
      );
}

@immutable
class ReceiptOrderInfo {
  const ReceiptOrderInfo({
    required this.id,
    required this.orderType,
    required this.paymentStatus,
    this.tableName,
    this.waiterName,
    this.customerName,
    this.customerPhone,
    this.paymentMethod,
    this.notes,
  });

  final String id;
  final String orderType;
  final String paymentStatus;
  final String? tableName;
  final String? waiterName;
  final String? customerName;
  final String? customerPhone;
  final String? paymentMethod;
  final String? notes;

  String get tableLabel => tableName ?? 'Takeaway';

  factory ReceiptOrderInfo.fromJson(Map<String, dynamic> json) =>
      ReceiptOrderInfo(
        id: json.str('id'),
        orderType: json.str('order_type'),
        paymentStatus: json.str('payment_status'),
        tableName: json.strOrNull('table_name'),
        waiterName: json.strOrNull('waiter_name'),
        customerName: json.strOrNull('customer_name'),
        customerPhone: json.strOrNull('customer_phone'),
        paymentMethod: json.strOrNull('payment_method'),
        notes: json.strOrNull('notes'),
      );
}

/// A render-agnostic tax invoice.
///
/// This is the contract of `GET /api/v1/orders/:id/print-payload` (Phase 0.4).
/// The server computes the tax breakdown once so the web HTML receipt, the
/// desktop ESC/POS receipt, and a Bluetooth handheld receipt all print
/// identical figures. Never re-derive totals from the lines on the client.
@immutable
class ReceiptDocument {
  const ReceiptDocument({
    required this.billNumber,
    required this.issuedAt,
    required this.timezone,
    required this.cafe,
    required this.order,
    required this.lines,
    required this.totals,
    required this.currency,
    this.docType = 'tax_invoice',
    this.pointsEarned = 0,
    this.pointsRedeemed = 0,
    this.footerEn,
    this.footerNe,
  });

  final String docType;
  final String billNumber;
  final DateTime issuedAt;
  final String timezone;
  final ReceiptCafe cafe;
  final ReceiptOrderInfo order;
  final List<ReceiptLine> lines;
  final ReceiptTotals totals;
  final String currency;
  final int pointsEarned;
  final int pointsRedeemed;
  final String? footerEn;
  final String? footerNe;

  String get footerText => footerEn ?? 'Thank you for visiting ${cafe.name}!';

  /// Whether the printed lines actually add up to the stated gross.
  ///
  /// Both this and [ReceiptTotals.reconciles] must hold before a receipt is
  /// considered printable.
  bool get linesReconcile {
    final sum = lines.fold(Decimal.zero, (Decimal acc, l) => acc + l.lineTotal);
    return Money.round(sum) == Money.round(totals.gross);
  }

  factory ReceiptDocument.fromJson(Map<String, dynamic> json) {
    final footer = json.mapOrNull('footer');
    final loyalty = json.mapOrNull('loyalty');
    return ReceiptDocument(
      docType: json.str('doc_type', 'tax_invoice'),
      billNumber: json.str('bill_number'),
      issuedAt: json.date('issued_at'),
      timezone: json.str('timezone', 'Asia/Kathmandu'),
      cafe: ReceiptCafe.fromJson(json.mapOrNull('cafe') ?? const {}),
      order: ReceiptOrderInfo.fromJson(json.mapOrNull('order') ?? const {}),
      lines: json.listOf('lines', ReceiptLine.fromJson),
      totals: ReceiptTotals.fromJson(json.mapOrNull('totals') ?? const {}),
      currency: json.str('currency', 'NPR'),
      pointsEarned: loyalty?.intVal('points_earned') ?? 0,
      pointsRedeemed: loyalty?.intVal('points_redeemed') ?? 0,
      footerEn: footer?.strOrNull('text_en'),
      footerNe: footer?.strOrNull('text_ne'),
    );
  }

  /// Builds a receipt entirely on-device.
  ///
  /// Used only when a bill is settled with no connectivity, so the customer
  /// still walks away with a compliant invoice. The figures are computed with
  /// the same [Money] helpers the server uses; on sync the server accepts the
  /// locally-minted bill number verbatim so paper and database agree.
  factory ReceiptDocument.offline({
    required String billNumber,
    required DateTime issuedAt,
    required CafeSettingsLike settings,
    required ReceiptOrderInfo order,
    required List<ReceiptLine> lines,
    Decimal? discount,
    Decimal? loyaltyDiscount,
  }) {
    final gross =
        Money.round(lines.fold(Decimal.zero, (Decimal a, l) => a + l.lineTotal));
    final disc = discount ?? Decimal.zero;
    final loyalty = loyaltyDiscount ?? Decimal.zero;
    final grandTotal = Money.round(gross - disc - loyalty);
    final vat = Money.vatInclusive(grandTotal, settings.vatPercentage);

    return ReceiptDocument(
      billNumber: billNumber,
      issuedAt: issuedAt.toUtc(),
      timezone: settings.timezone,
      cafe: ReceiptCafe(
        name: settings.cafeName,
        address: settings.address,
        phone: settings.phone,
        panNumber: settings.panNumber,
      ),
      order: order,
      lines: lines,
      totals: ReceiptTotals(
        gross: gross,
        discount: disc,
        loyaltyDiscount: loyalty,
        // Subtract rather than compute independently so the pair always sums.
        taxable: Money.round(grandTotal - vat),
        vatPercentage: settings.vatPercentage,
        vatAmount: vat,
        grandTotal: grandTotal,
        grandTotalInWords: amountInWords(grandTotal),
      ),
      currency: settings.currency,
      footerEn: settings.receiptFooterEn,
    );
  }
}

/// The subset of cafe settings an offline receipt needs.
///
/// Declared structurally so both the API model and a local database row can
/// satisfy it without one depending on the other.
abstract class CafeSettingsLike {
  String get cafeName;
  Decimal get vatPercentage;
  String get currency;
  String get timezone;
  String? get address;
  String? get phone;
  String? get panNumber;
  String? get receiptFooterEn;
}
