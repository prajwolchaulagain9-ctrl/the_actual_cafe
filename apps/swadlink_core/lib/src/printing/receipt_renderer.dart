import 'dart:typed_data';

import '../models/models.dart';
import '../models/receipt.dart';
import '../money/money.dart';
import 'escpos.dart';

/// Renders a [ReceiptDocument] as ESC/POS bytes.
///
/// The document comes from `GET /orders/:id/print-payload` (Phase 0.4) or, with
/// no connectivity, from [ReceiptDocument.offline]. Either way the figures are
/// already computed — this class formats, it never calculates. Re-deriving totals
/// here is how a printed receipt ends up disagreeing with the database.
class ReceiptRenderer {
  const ReceiptRenderer({this.paper = PaperWidth.mm80});

  final PaperWidth paper;

  /// A customer tax invoice.
  ///
  /// [openDrawer] pulses the cash drawer, which should only happen on a cash
  /// settlement — kicking it open for a wallet payment is a security problem in
  /// a busy cafe.
  Uint8List renderInvoice(
    ReceiptDocument doc, {
    bool openDrawer = false,
    bool isReprint = false,
  }) {
    final b = EscPosBuilder(paper);
    b.reset();
    b.raw(EscPos.codepage(0));

    // Header
    b.centered(doc.cafe.name.toUpperCase(), bold: true, doubleSize: true);
    if (doc.cafe.address != null) b.centered(doc.cafe.address!);
    if (doc.cafe.phone != null) b.centered('Phone: ${doc.cafe.phone}');
    if (doc.cafe.panNumber != null) {
      b.centered('PAN/VAT No: ${doc.cafe.panNumber}');
    }
    b.blank();
    b.centered('TAX INVOICE', bold: true);

    // A reprint must be visually distinct: an unmarked duplicate can be passed
    // off as a second sale, and it confuses end-of-day cash reconciliation.
    if (isReprint) b.centered('*** REPRINT ***', bold: true);
    b.rule();

    // Bill metadata
    b.row('Bill No.:', doc.billNumber, bold: true);
    b.row('Date:', _formatDateTime(doc.issuedAt));
    b.row('Table:', doc.order.tableLabel);
    if (doc.order.waiterName != null) b.row('Served by:', doc.order.waiterName!);
    if (doc.order.customerName != null) {
      b.row('Customer:', doc.order.customerName!);
    }
    if (doc.order.paymentMethod != null) {
      b.row('Payment:', doc.order.paymentMethod!.toUpperCase());
    }
    b.rule();

    // Line items
    b.row('ITEM', '   RATE      AMT');
    b.rule();
    for (final line in doc.lines) {
      b.itemRow(
        quantity: line.quantity,
        name: _printable(line.nameEn),
        rate: Money.format(line.unitPrice),
        amount: Money.format(line.lineTotal),
      );
      if (line.specialInstructions != null &&
          line.specialInstructions!.isNotEmpty) {
        b.wrapped(line.specialInstructions!, prefix: '   * ');
      }
    }
    b.rule();

    // Totals
    final t = doc.totals;
    b.row('Sub Total', Money.format(t.gross));
    if (t.discount > Money.parse(0)) {
      b.row('Discount', '-${Money.format(t.discount)}');
    }
    if (t.loyaltyDiscount > Money.parse(0)) {
      b.row('Loyalty Discount', '-${Money.format(t.loyaltyDiscount)}');
    }

    // A cafe below the VAT threshold runs at 0% and must not print a tax line —
    // showing "0% VAT 0.00" on an invoice invites questions from an auditor.
    if (t.chargesVat) {
      b.row('Taxable Amount', Money.format(t.taxable));
      b.row('${_ratePercent(t.vatPercentage)}% VAT', Money.format(t.vatAmount));
    }
    b.rule(char: '=');
    b.row('GRAND TOTAL (${doc.currency})', Money.format(t.grandTotal), bold: true);
    b.rule(char: '=');

    b.blank();
    b.wrapped('In Words: ${t.grandTotalInWords}');

    if (doc.pointsEarned > 0) {
      b.blank();
      b.row('Loyalty points earned', '${doc.pointsEarned}');
    }

    b.blank();
    b.centered(_printable(doc.footerText));

    if (openDrawer) b.kickDrawer();
    b.feedAndCut();
    return b.build();
  }

  /// A kitchen ticket.
  ///
  /// Deliberately different from the invoice: no prices (kitchen staff do not
  /// need them and they slow reading), large type, and instructions emphasised.
  /// A KOT is read at arm's length in a hot, busy room.
  Uint8List renderKot({
    required Order order,
    required DateTime printedAt,
    String? kotNumber,
    bool isReprint = false,
  }) {
    final b = EscPosBuilder(PaperWidth.mm58);
    b.reset();
    b.raw(EscPos.codepage(0));

    b.centered('KITCHEN ORDER', bold: true, doubleSize: true);
    if (isReprint) b.centered('*** REPRINT ***', bold: true);
    b.rule();

    b.raw(EscPos.sizeDoubleHeight);
    b.textLine(order.tableLabel);
    b.raw(EscPos.sizeNormal);

    b.row('KOT:', kotNumber ?? order.displayBillNumber);
    b.row('Time:', _formatTime(printedAt));
    if (order.waiterName != null) b.row('Waiter:', order.waiterName!);
    b.rule();

    for (final item in order.items) {
      // Double height for the item lines — the whole point of a KOT is that it
      // is legible from across a kitchen.
      b.raw(EscPos.sizeDoubleHeight);
      b.textLine('${item.quantity} x ${_printable(item.displayName)}');
      b.raw(EscPos.sizeNormal);
      if (item.specialInstructions != null &&
          item.specialInstructions!.isNotEmpty) {
        b.raw(EscPos.bold(on: true));
        b.wrapped(item.specialInstructions!, prefix: '  >> ');
        b.raw(EscPos.bold(on: false));
      }
    }

    if (order.kitchenNotes != null && order.kitchenNotes!.isNotEmpty) {
      b.rule();
      b.raw(EscPos.bold(on: true));
      b.wrapped('NOTE: ${order.kitchenNotes}');
      b.raw(EscPos.bold(on: false));
    }

    b.rule();
    // No drawer kick on a KOT — the kitchen printer has no drawer, and the
    // command would be silently discarded anyway.
    b.feedAndCut();
    return b.build();
  }

  /// A short diagnostic slip for the printer setup screen.
  ///
  /// Field staff need to confirm a printer works without calling support, and
  /// this exercises every feature a real receipt uses: alignment, bold, sizing,
  /// the column budget, and the cutter.
  Uint8List renderTestPage({required String stationLabel}) {
    final b = EscPosBuilder(paper);
    b.reset();
    b.raw(EscPos.codepage(0));
    b.centered('SWADLINK TEST PRINT', bold: true, doubleSize: true);
    b.rule();
    b.row('Station:', stationLabel);
    b.row('Paper:', '${paper.columns} columns');
    b.rule();
    b.textLine('Normal text');
    b.raw(EscPos.bold(on: true));
    b.textLine('Bold text');
    b.raw(EscPos.bold(on: false));
    b.raw(EscPos.sizeDoubleBoth);
    b.textLine('Large');
    b.raw(EscPos.sizeNormal);
    b.rule();
    // A ruler so the operator can confirm the column budget matches the paper.
    b.textLine('1234567890' * (paper.columns ~/ 10));
    b.rule();
    b.centered('If this looks correct,');
    b.centered('the printer is ready.');
    b.feedAndCut();
    return b.build();
  }

  /// Replaces characters no single-byte codepage can render.
  ///
  /// Devanagari cannot be printed as ESC/POS text at all. Rather than emit
  /// mojibake, unprintable runs are dropped; the desktop app rasterises those
  /// lines separately. Latin names are unaffected.
  static String _printable(String value) {
    if (!EscPos.needsRaster(value)) return value;
    final kept = value.runes.where((r) => r <= 0xFF).toList();
    final ascii = String.fromCharCodes(kept).trim();
    return ascii.isEmpty ? '[item]' : ascii;
  }

  static String _two(int v) => v.toString().padLeft(2, '0');

  /// Formats a tax rate without pointless decimals: "13%", not "13.00%".
  /// Fractional rates keep their precision.
  static String _ratePercent(dynamic rate) {
    final text = Money.format(Money.parse(rate));
    if (text.endsWith('.00')) return text.substring(0, text.length - 3);
    return text;
  }

  static String _formatDateTime(DateTime utc) {
    final d = utc.toLocal();
    return '${_two(d.day)}/${_two(d.month)}/${d.year} ${_two(d.hour)}:${_two(d.minute)}';
  }

  static String _formatTime(DateTime t) {
    final d = t.toLocal();
    return '${_two(d.hour)}:${_two(d.minute)}';
  }
}
