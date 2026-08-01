import 'package:decimal/decimal.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

class _Settings implements CafeSettingsLike {
  _Settings(this.vatPercentage);
  @override
  final Decimal vatPercentage;
  @override
  String get cafeName => 'Everest Cafe';
  @override
  String get currency => 'NPR';
  @override
  String get timezone => 'Asia/Kathmandu';
  @override
  String? get address => 'Thamel, Kathmandu';
  @override
  String? get phone => '9800000000';
  @override
  String? get panNumber => '301234567';
  @override
  String? get receiptFooterEn => 'Dhanyabad!';
}

void main() {
  Decimal d(String s) => Decimal.parse(s);

  // The exact payload GET /orders/:id/print-payload returns (Phase 0.4).
  final serverPayload = <String, dynamic>{
    'doc_type': 'tax_invoice',
    'bill_number': 'B20260731-D1-004',
    'issued_at': '2026-07-31T04:15:00.000Z',
    'timezone': 'Asia/Kathmandu',
    'cafe': {
      'name': 'Everest Cafe',
      'address': 'Thamel',
      'phone': '9800000000',
      'pan_number': '301234567',
    },
    'order': {
      'id': 'ord-1234abcd',
      'order_type': 'dine_in',
      'payment_status': 'paid',
      'table_name': 'T-7',
      'waiter_name': 'Sita',
      'payment_method': 'cash',
    },
    'lines': [
      {'sn': 1, 'name_en': 'Momo', 'quantity': 2, 'unit_price': '185.00', 'line_total': '370.00'},
      {'sn': 2, 'name_en': 'Thukpa', 'quantity': 1, 'unit_price': '245.00', 'line_total': '245.00'},
    ],
    'totals': {
      'gross': '615.00',
      'discount': '0.00',
      'loyalty_discount': '0.00',
      'taxable': '544.25',
      'vat_percentage': '13.00',
      'vat_amount': '70.75',
      'grand_total': '615.00',
      'grand_total_in_words': 'Six Hundred Fifteen Rupees Only',
    },
    'loyalty': {'points_earned': 6, 'points_redeemed': 0},
    'footer': {'text_en': 'Dhanyabad!', 'text_ne': null},
    'currency': 'NPR',
  };

  group('ReceiptDocument.fromJson', () {
    test('parses the server payload', () {
      final doc = ReceiptDocument.fromJson(serverPayload);
      expect(doc.docType, 'tax_invoice');
      expect(doc.billNumber, 'B20260731-D1-004');
      expect(doc.cafe.panNumber, '301234567');
      expect(doc.order.tableLabel, 'T-7');
      expect(doc.lines.length, 2);
      expect(doc.currency, 'NPR');
      expect(doc.pointsEarned, 6);
      expect(doc.footerText, 'Dhanyabad!');
    });

    test('rates are exact, not rounded to the nearest 10', () {
      // The pre-Phase-0 renderer did Math.round(unit_price/10)*10, turning 185
      // into 190 and 245 into 250 — so the printed lines no longer summed to the
      // total. That is an audit problem on a tax invoice.
      final doc = ReceiptDocument.fromJson(serverPayload);
      expect(doc.lines[0].unitPrice, d('185.00'));
      expect(doc.lines[1].unitPrice, d('245.00'));
    });

    test('both reconciliation invariants hold', () {
      final doc = ReceiptDocument.fromJson(serverPayload);
      expect(doc.linesReconcile, isTrue, reason: 'lines must sum to gross');
      expect(doc.totals.reconciles, isTrue, reason: 'taxable + vat must equal total');
    });

    test('detects a payload whose lines do not add up', () {
      // Guards the guard: if the server ever regresses, the app must notice
      // rather than print a bad invoice.
      final broken = {
        ...serverPayload,
        'lines': [
          {'sn': 1, 'name_en': 'Momo', 'quantity': 2, 'unit_price': '190.00', 'line_total': '380.00'},
          {'sn': 2, 'name_en': 'Thukpa', 'quantity': 1, 'unit_price': '250.00', 'line_total': '250.00'},
        ],
      };
      expect(ReceiptDocument.fromJson(broken).linesReconcile, isFalse);
    });

    test('a missing footer falls back to a thank-you', () {
      final doc = ReceiptDocument.fromJson({...serverPayload, 'footer': null});
      expect(doc.footerText, 'Thank you for visiting Everest Cafe!');
    });

    test('an empty payload does not throw', () {
      final doc = ReceiptDocument.fromJson(const {});
      expect(doc.lines, isEmpty);
      expect(doc.totals.grandTotal, Decimal.zero);
      expect(doc.timezone, 'Asia/Kathmandu');
    });

    test('issued_at is UTC so it can be rendered in the cafe timezone', () {
      final doc = ReceiptDocument.fromJson(serverPayload);
      expect(doc.issuedAt.isUtc, isTrue);
    });
  });

  group('ReceiptDocument.offline — printed with no connectivity', () {
    test('builds an invoice that reconciles at 13%', () {
      final doc = ReceiptDocument.offline(
        billNumber: 'B20260731-D1-005',
        issuedAt: DateTime.utc(2026, 7, 31, 5),
        settings: _Settings(d('13')),
        order: const ReceiptOrderInfo(
          id: 'local-1', orderType: 'dine_in', paymentStatus: 'paid',
          tableName: 'T-3', paymentMethod: 'cash',
        ),
        lines: [
          ReceiptLine(sn: 1, nameEn: 'Momo', quantity: 2, unitPrice: d('185'), lineTotal: d('370')),
          ReceiptLine(sn: 2, nameEn: 'Thukpa', quantity: 1, unitPrice: d('245'), lineTotal: d('245')),
        ],
      );

      expect(doc.totals.gross, d('615.00'));
      expect(doc.totals.grandTotal, d('615.00'));
      // Must match what the server would have produced for the same order.
      expect(doc.totals.vatAmount, d('70.75'));
      expect(doc.totals.taxable, d('544.25'));
      expect(doc.totals.grandTotalInWords, 'Six Hundred Fifteen Rupees Only');
      expect(doc.linesReconcile, isTrue);
      expect(doc.totals.reconciles, isTrue);
      expect(doc.billNumber, 'B20260731-D1-005');
    });

    test('a 0% cafe prints no tax line', () {
      final doc = ReceiptDocument.offline(
        billNumber: 'B20260731-D1-006',
        issuedAt: DateTime.utc(2026, 7, 31),
        settings: _Settings(Decimal.zero),
        order: const ReceiptOrderInfo(
            id: 'l2', orderType: 'takeaway', paymentStatus: 'paid'),
        lines: [
          ReceiptLine(sn: 1, nameEn: 'Tea', quantity: 3, unitPrice: d('100'), lineTotal: d('300')),
        ],
      );
      expect(doc.totals.chargesVat, isFalse);
      expect(doc.totals.vatAmount, Decimal.zero);
      expect(doc.totals.taxable, d('300.00'));
      expect(doc.totals.reconciles, isTrue);
    });

    test('discounts reduce the total and still reconcile', () {
      final doc = ReceiptDocument.offline(
        billNumber: 'B20260731-D1-007',
        issuedAt: DateTime.utc(2026, 7, 31),
        settings: _Settings(d('13')),
        order: const ReceiptOrderInfo(
            id: 'l3', orderType: 'dine_in', paymentStatus: 'paid'),
        lines: [
          ReceiptLine(sn: 1, nameEn: 'Set Meal', quantity: 1, unitPrice: d('1000'), lineTotal: d('1000')),
        ],
        discount: d('100'),
      );
      expect(doc.totals.gross, d('1000.00'));
      expect(doc.totals.discount, d('100.00'));
      expect(doc.totals.grandTotal, d('900.00'));
      expect(doc.totals.reconciles, isTrue);
    });

    test('offline and server receipts agree on the same input', () {
      // The whole point: a customer must not be able to tell whether their
      // receipt was printed online or offline.
      final offline = ReceiptDocument.offline(
        billNumber: 'B20260731-D1-004',
        issuedAt: DateTime.utc(2026, 7, 31, 4, 15),
        settings: _Settings(d('13')),
        order: const ReceiptOrderInfo(
            id: 'ord-1234abcd', orderType: 'dine_in', paymentStatus: 'paid'),
        lines: [
          ReceiptLine(sn: 1, nameEn: 'Momo', quantity: 2, unitPrice: d('185'), lineTotal: d('370')),
          ReceiptLine(sn: 2, nameEn: 'Thukpa', quantity: 1, unitPrice: d('245'), lineTotal: d('245')),
        ],
      );
      final server = ReceiptDocument.fromJson(serverPayload);

      expect(offline.totals.gross, server.totals.gross);
      expect(offline.totals.taxable, server.totals.taxable);
      expect(offline.totals.vatAmount, server.totals.vatAmount);
      expect(offline.totals.grandTotal, server.totals.grandTotal);
      expect(offline.totals.grandTotalInWords, server.totals.grandTotalInWords);
    });
  });
}
