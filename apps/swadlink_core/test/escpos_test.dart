import 'dart:typed_data';

import 'package:decimal/decimal.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// Golden tests over the exact bytes sent to a thermal printer.
///
/// No printer is available, so correctness is asserted at the byte level rather
/// than discovered by feeding paper through a device. A wrong control byte does
/// not throw — it silently prints garbage, so these assertions are the only
/// thing standing between a code change and an unreadable receipt.
void main() {
  Decimal d(String s) => Decimal.parse(s);

  /// Finds a byte sequence, so tests assert on commands rather than offsets.
  bool hasBytes(Uint8List haystack, List<int> needle) {
    outer:
    for (var i = 0; i <= haystack.length - needle.length; i++) {
      for (var j = 0; j < needle.length; j++) {
        if (haystack[i + j] != needle[j]) continue outer;
      }
      return true;
    }
    return false;
  }

  final doc = ReceiptDocument(
    billNumber: 'B20260801-D1-004',
    issuedAt: DateTime.utc(2026, 8, 1, 4, 15),
    timezone: 'Asia/Kathmandu',
    cafe: const ReceiptCafe(
      name: 'Everest Cafe',
      address: 'Thamel, Kathmandu',
      phone: '9800000000',
      panNumber: '301234567',
    ),
    order: const ReceiptOrderInfo(
      id: 'ord-1',
      orderType: 'dine_in',
      paymentStatus: 'paid',
      tableName: 'T-7',
      waiterName: 'Sita',
      paymentMethod: 'cash',
    ),
    lines: [
      ReceiptLine(sn: 1, nameEn: 'Chicken Momo', quantity: 2, unitPrice: d('185'), lineTotal: d('370')),
      ReceiptLine(sn: 2, nameEn: 'Thukpa', quantity: 1, unitPrice: d('245'), lineTotal: d('245')),
    ],
    totals: ReceiptTotals(
      gross: d('615'),
      discount: Decimal.zero,
      loyaltyDiscount: Decimal.zero,
      taxable: d('544.25'),
      vatPercentage: d('13'),
      vatAmount: d('70.75'),
      grandTotal: d('615'),
      grandTotalInWords: 'Six Hundred Fifteen Rupees Only',
    ),
    currency: 'NPR',
    footerEn: 'Dhanyabad!',
  );

  group('EscPos command bytes', () {
    test('initialize is ESC @', () {
      expect(EscPos.initialize, [0x1B, 0x40]);
    });

    test('alignment', () {
      expect(EscPos.alignLeft, [0x1B, 0x61, 0]);
      expect(EscPos.alignCenter, [0x1B, 0x61, 1]);
      expect(EscPos.alignRight, [0x1B, 0x61, 2]);
    });

    test('bold on/off is ESC E', () {
      expect(EscPos.bold(on: true), [0x1B, 0x45, 1]);
      expect(EscPos.bold(on: false), [0x1B, 0x45, 0]);
    });

    test('size packs width and height into one nibble pair', () {
      expect(EscPos.sizeNormal, [0x1D, 0x21, 0x00]);
      expect(EscPos.sizeDoubleHeight, [0x1D, 0x21, 0x01]);
      expect(EscPos.sizeDoubleBoth, [0x1D, 0x21, 0x11]);
    });

    test('partial cut is GS V 1', () {
      // A full cut (GS V 0) drops the slip on the floor; receipt printers want
      // a partial cut so it stays attached until torn.
      expect(EscPos.cut, [0x1D, 0x56, 0x01]);
    });

    test('drawer kick is ESC p on pin 2 with 50ms pulses', () {
      expect(EscPos.drawerKick(), [0x1B, 0x70, 0x00, 0x32, 0x32]);
    });

    test('text encodes as single-byte, replacing what a codepage cannot show', () {
      expect(EscPos.text('Momo'), [0x4D, 0x6F, 0x6D, 0x6F]);
      // Devanagari has no ESC/POS codepage — must degrade, never throw.
      final ne = EscPos.text('मम');
      expect(ne.every((b) => b <= 0xFF), isTrue);
      expect(ne, [0x3F, 0x3F]);
    });

    test('needsRaster flags text requiring image rendering', () {
      expect(EscPos.needsRaster('Chicken Momo'), isFalse);
      expect(EscPos.needsRaster('कुखुरा मम'), isTrue);
    });
  });

  group('EscPosBuilder layout', () {
    test('paper width sets the column budget', () {
      expect(PaperWidth.mm58.columns, 32);
      expect(PaperWidth.mm80.columns, 48);
    });

    test('row pads label and value to the full width', () {
      final b = EscPosBuilder(PaperWidth.mm80)..row('Sub Total', '615.00');
      final line = b.plainText.trim();
      expect(line.length, 48);
      expect(line.startsWith('Sub Total'), isTrue);
      expect(line.endsWith('615.00'), isTrue);
    });

    test('row truncates an overlong label rather than wrapping', () {
      // A wrapped total line is worse than an abbreviated one.
      final b = EscPosBuilder(PaperWidth.mm58)
        ..row('An extremely long label that will not fit at all', '1234.00');
      for (final line in b.plainText.trim().split('\n')) {
        expect(line.length, lessThanOrEqualTo(32));
      }
    });

    test('rule spans exactly the paper width', () {
      final b = EscPosBuilder(PaperWidth.mm80)..rule();
      expect(b.plainText.trim().length, 48);
    });

    test('itemRow keeps the amount column aligned', () {
      final b = EscPosBuilder(PaperWidth.mm80)
        ..itemRow(quantity: 2, name: 'Chicken Momo', rate: '185.00', amount: '370.00')
        ..itemRow(quantity: 1, name: 'A Very Long Item Name That Overflows', rate: '245.00', amount: '245.00');
      final lines = b.plainText.trim().split('\n');
      expect(lines.length, 2);
      for (final l in lines) {
        expect(l.trimRight().length, lessThanOrEqualTo(48));
        expect(l.trimRight().endsWith('.00'), isTrue);
      }
    });

    test('wrapped breaks long text on spaces within the column budget', () {
      final b = EscPosBuilder(PaperWidth.mm58)
        ..wrapped('No onions no garlic extra spicy please and make it quick');
      final lines = b.plainText.trim().split('\n');
      expect(lines.length, greaterThan(1));
      for (final l in lines) {
        expect(l.length, lessThanOrEqualTo(32));
      }
      // No word may be split mid-way.
      expect(b.plainText.replaceAll('\n', ' '), contains('garlic'));
    });

    test('wrapped does not loop forever on a word longer than the paper', () {
      final b = EscPosBuilder(PaperWidth.mm58)..wrapped('x' * 100);
      expect(b.plainText.trim().split('\n').length, 4);
    });
  });

  group('invoice rendering', () {
    test('starts with an initialize so it inherits no prior state', () {
      // Printers retain bold/alignment/codepage between jobs; a receipt that
      // follows a KOT would otherwise print double-height.
      final bytes = const ReceiptRenderer().renderInvoice(doc);
      expect(bytes[0], 0x1B);
      expect(bytes[1], 0x40);
    });

    test('ends with a cut', () {
      final bytes = const ReceiptRenderer().renderInvoice(doc);
      expect(hasBytes(bytes, [0x1D, 0x56, 0x01]), isTrue);
      final tail = bytes.sublist(bytes.length - 3);
      expect(tail, [0x1D, 0x56, 0x01]);
    });

    test('contains every figure a tax invoice legally needs', () {
      final text = _plain(const ReceiptRenderer().renderInvoice(doc));
      expect(text, contains('EVEREST CAFE'));
      expect(text, contains('TAX INVOICE'));
      expect(text, contains('301234567'));        // PAN
      expect(text, contains('B20260801-D1-004')); // bill number
      expect(text, contains('13% VAT'));
      expect(text, contains('70.75'));            // VAT amount
      expect(text, contains('544.25'));           // taxable
      expect(text, contains('615.00'));           // grand total
      expect(text, contains('Six Hundred Fifteen Rupees Only'));
      expect(text, contains('Dhanyabad!'));
    });

    test('prints true rates, never rounded to a display step', () {
      // The pre-Phase-0 web renderer rounded rates to the nearest 10, so lines
      // stopped summing to the total. Guard against that reappearing here.
      final text = _plain(const ReceiptRenderer().renderInvoice(doc));
      expect(text, contains('185.00'));
      expect(text, contains('245.00'));
      expect(text.contains('190.00'), isFalse);
      expect(text.contains('250.00'), isFalse);
    });

    test('a 0% VAT cafe prints no tax line at all', () {
      final zeroVat = ReceiptDocument(
        billNumber: 'B1', issuedAt: DateTime.utc(2026, 8, 1),
        timezone: 'Asia/Kathmandu',
        cafe: const ReceiptCafe(name: 'Tea Shop'),
        order: const ReceiptOrderInfo(id: 'o', orderType: 'takeaway', paymentStatus: 'paid'),
        lines: [ReceiptLine(sn: 1, nameEn: 'Tea', quantity: 3, unitPrice: d('100'), lineTotal: d('300'))],
        totals: ReceiptTotals(
          gross: d('300'), discount: Decimal.zero, loyaltyDiscount: Decimal.zero,
          taxable: d('300'), vatPercentage: Decimal.zero, vatAmount: Decimal.zero,
          grandTotal: d('300'), grandTotalInWords: 'Three Hundred Rupees Only',
        ),
        currency: 'NPR',
      );
      final text = _plain(const ReceiptRenderer().renderInvoice(zeroVat));
      expect(text.contains('VAT'), isFalse,
          reason: 'a phantom 0% tax line invites auditor questions');
      expect(text, contains('300.00'));
    });

    test('kicks the drawer only when asked', () {
      const r = ReceiptRenderer();
      expect(hasBytes(r.renderInvoice(doc, openDrawer: true), [0x1B, 0x70]), isTrue);
      // Opening the till for a wallet payment is a security problem.
      expect(hasBytes(r.renderInvoice(doc), [0x1B, 0x70]), isFalse);
    });

    test('a reprint is visibly marked', () {
      // An unmarked duplicate can be passed off as a second sale and breaks
      // end-of-day cash reconciliation.
      final text = _plain(const ReceiptRenderer().renderInvoice(doc, isReprint: true));
      expect(text, contains('REPRINT'));
      expect(_plain(const ReceiptRenderer().renderInvoice(doc)).contains('REPRINT'), isFalse);
    });

    test('58mm renders without overflowing any line', () {
      final bytes = const ReceiptRenderer(paper: PaperWidth.mm58).renderInvoice(doc);
      for (final line in _plain(bytes).split('\n')) {
        expect(line.trimRight().length, lessThanOrEqualTo(32));
      }
    });

    test('discounts appear only when non-zero', () {
      final discounted = ReceiptDocument(
        billNumber: 'B2', issuedAt: DateTime.utc(2026, 8, 1),
        timezone: 'Asia/Kathmandu',
        cafe: const ReceiptCafe(name: 'Cafe'),
        order: const ReceiptOrderInfo(id: 'o', orderType: 'dine_in', paymentStatus: 'paid'),
        lines: [ReceiptLine(sn: 1, nameEn: 'Set', quantity: 1, unitPrice: d('1000'), lineTotal: d('1000'))],
        totals: ReceiptTotals(
          gross: d('1000'), discount: d('100'), loyaltyDiscount: d('50'),
          taxable: d('752.21'), vatPercentage: d('13'), vatAmount: d('97.79'),
          grandTotal: d('850'), grandTotalInWords: 'Eight Hundred Fifty Rupees Only',
        ),
        currency: 'NPR',
      );
      final text = _plain(const ReceiptRenderer().renderInvoice(discounted));
      expect(text, contains('-100.00'));
      expect(text, contains('-50.00'));
      // The undiscounted receipt must not show a zero discount row.
      expect(_plain(const ReceiptRenderer().renderInvoice(doc)).contains('Discount'), isFalse);
    });

    test('Devanagari item names degrade instead of emitting mojibake', () {
      final ne = ReceiptDocument(
        billNumber: 'B3', issuedAt: DateTime.utc(2026, 8, 1),
        timezone: 'Asia/Kathmandu',
        cafe: const ReceiptCafe(name: 'Cafe'),
        order: const ReceiptOrderInfo(id: 'o', orderType: 'dine_in', paymentStatus: 'paid'),
        lines: [ReceiptLine(sn: 1, nameEn: 'कुखुरा मम', quantity: 1, unitPrice: d('200'), lineTotal: d('200'))],
        totals: ReceiptTotals(
          gross: d('200'), discount: Decimal.zero, loyaltyDiscount: Decimal.zero,
          taxable: d('177'), vatPercentage: d('13'), vatAmount: d('23'),
          grandTotal: d('200'), grandTotalInWords: 'Two Hundred Rupees Only',
        ),
        currency: 'NPR',
      );
      final bytes = const ReceiptRenderer().renderInvoice(ne);
      expect(bytes.every((b) => b <= 0xFF), isTrue);
      expect(_plain(bytes), contains('[item]'));
      expect(_plain(bytes), contains('200.00'));
    });
  });

  group('KOT rendering', () {
    final order = Order.fromJson({
      'id': 'ord-abc12345',
      'cafe_id': 'c1',
      'status': 'confirmed',
      'order_type': 'dine_in',
      'subtotal': '615.00', 'vat_amount': '70.75', 'discount_amount': '0.00',
      'loyalty_discount_amount': '0.00', 'grand_total': '615.00',
      'payment_status': 'unpaid',
      'created_at': '2026-08-01T04:00:00.000Z',
      'kitchen_notes': 'Table is in a hurry',
      'table': {'name': 'T-7'},
      'waiter': {'name': 'Sita'},
      'items': [
        {
          'id': 'i1', 'menu_item_id': 'm1', 'quantity': 2,
          'unit_price': '185.00', 'subtotal': '370.00', 'status': 'pending',
          'special_instructions': 'No onions',
          'menu_item': {'name_en': 'Chicken Momo'},
        },
      ],
    });

    test('shows quantities, table and notes but never prices', () {
      final text = _plain(const ReceiptRenderer()
          .renderKot(order: order, printedAt: DateTime.utc(2026, 8, 1, 4, 5)));
      expect(text, contains('KITCHEN ORDER'));
      expect(text, contains('T-7'));
      expect(text, contains('2 x Chicken Momo'));
      expect(text, contains('No onions'));
      expect(text, contains('Table is in a hurry'));
      // Kitchen staff do not need prices and they slow the ticket down.
      expect(text.contains('185'), isFalse);
      expect(text.contains('615'), isFalse);
    });

    test('uses double height so it reads from across a kitchen', () {
      final bytes = const ReceiptRenderer()
          .renderKot(order: order, printedAt: DateTime.utc(2026, 8, 1));
      expect(hasBytes(bytes, [0x1D, 0x21, 0x01]), isTrue);
    });

    test('never kicks a drawer', () {
      // The kitchen printer has no drawer.
      final bytes = const ReceiptRenderer()
          .renderKot(order: order, printedAt: DateTime.utc(2026, 8, 1));
      expect(hasBytes(bytes, [0x1B, 0x70]), isFalse);
    });

    test('fits 58mm paper', () {
      final bytes = const ReceiptRenderer()
          .renderKot(order: order, printedAt: DateTime.utc(2026, 8, 1));
      for (final line in _plain(bytes).split('\n')) {
        expect(line.trimRight().length, lessThanOrEqualTo(32));
      }
    });

    test('initialises and cuts', () {
      final bytes = const ReceiptRenderer()
          .renderKot(order: order, printedAt: DateTime.utc(2026, 8, 1));
      expect(bytes.sublist(0, 2), [0x1B, 0x40]);
      expect(bytes.sublist(bytes.length - 3), [0x1D, 0x56, 0x01]);
    });
  });

  group('test page', () {
    test('exercises every feature a real receipt uses', () {
      // Field staff must be able to self-diagnose without calling support.
      final bytes = const ReceiptRenderer().renderTestPage(stationLabel: 'Till 1');
      final text = _plain(bytes);
      expect(text, contains('SWADLINK TEST PRINT'));
      expect(text, contains('Till 1'));
      expect(text, contains('48 columns'));
      expect(hasBytes(bytes, [0x1B, 0x45, 0x01]), isTrue); // bold
      expect(hasBytes(bytes, [0x1D, 0x21, 0x11]), isTrue); // double size
      expect(hasBytes(bytes, [0x1D, 0x56, 0x01]), isTrue); // cut
    });
  });

  group('PrintJobRunner', () {
    test('sends the bytes once on success', () async {
      final t = FakePrinterTransport();
      final result = await PrintJobRunner(t).run(_profile(), Uint8List.fromList([1, 2, 3]));
      expect(result.ok, isTrue);
      expect(t.jobCount, 1);
      expect(t.lastJob, [1, 2, 3]);
    });

    test('retries once, then reports failure rather than hanging', () async {
      final t = FakePrinterTransport(available: false);
      final result = await PrintJobRunner(t).run(_profile(), Uint8List.fromList([1]));
      expect(result.ok, isFalse);
      expect(result.attempts, 2);
      expect(result.message, contains('offline'));
    });

    test('prints the configured number of copies', () async {
      final t = FakePrinterTransport();
      final result = await PrintJobRunner(t)
          .runCopies(_profile(copies: 2), Uint8List.fromList([1]));
      expect(result.ok, isTrue);
      expect(t.jobCount, 2);
    });

    test('partial success still counts as printed', () async {
      // Copy 1 reached the customer; copy 2 failing is a warning, not a failed
      // sale.
      final t = FakePrinterTransport(failAfter: 1);
      final result = await PrintJobRunner(t)
          .runCopies(_profile(copies: 2), Uint8List.fromList([1]));
      expect(result.ok, isTrue);
      expect(result.partial, isTrue);
      expect(result.copiesPrinted, 1);
      expect(result.message, contains('1 of 2'));
    });
  });

  group('PrinterProfile', () {
    test('round-trips through JSON so it can be persisted per station', () {
      const p = PrinterProfile(
        id: 'p1', label: 'Till 1', connection: PrinterConnection.network,
        address: '192.168.1.50:9100', paperColumns: 48, copies: 2,
        kicksDrawer: true, codepage: 0,
      );
      final back = PrinterProfile.fromJson(p.toJson());
      expect(back.id, p.id);
      expect(back.connection, PrinterConnection.network);
      expect(back.address, '192.168.1.50:9100');
      expect(back.kicksDrawer, isTrue);
      expect(back.copies, 2);
    });

    test('an unknown connection falls back to USB rather than throwing', () {
      final p = PrinterProfile.fromJson({'id': 'x', 'connection': 'teleport'});
      expect(p.connection, PrinterConnection.usb);
    });

    test('all four transports are represented', () {
      expect(PrinterConnection.values.length, 4);
    });
  });
}

PrinterProfile _profile({int copies = 1}) => PrinterProfile(
      id: 'p1',
      label: 'Test',
      connection: PrinterConnection.usb,
      address: 'usb://test',
      copies: copies,
    );

/// Strips ESC/POS control sequences, leaving the human-readable text.
String _plain(Uint8List bytes) {
  final b = EscPosBuilder(PaperWidth.mm80)..raw(bytes);
  return b.plainText;
}
