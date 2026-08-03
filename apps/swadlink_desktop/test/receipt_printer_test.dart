import 'dart:typed_data';

import 'package:decimal/decimal.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_desktop/printing.dart';
import 'package:swadlink_desktop/transports/transports.dart';

/// Tests for the invariant that keeps a cafe's money safe:
///
///   **A printer fault must never unwind a settled bill.**
///
/// A bill is committed (server or outbox) BEFORE it is printed. If any print
/// path could throw back into the settle flow, a paper jam would void a payment
/// the customer has already made. Every method on [ReceiptPrinter] therefore
/// returns a [PrintResult] and never throws — these tests prove it for each way
/// a transport can fail.
void main() {
  const profile = PrinterProfile(
    id: 'station',
    label: 'Counter',
    connection: PrinterConnection.network,
    address: '192.168.1.50:9100',
  );

  final doc = ReceiptDocument(
    billNumber: 'D1-20260803-001',
    issuedAt: DateTime.utc(2026, 8, 3, 10),
    timezone: 'Asia/Kathmandu',
    cafe: const ReceiptCafe(name: 'Test Cafe'),
    order: const ReceiptOrderInfo(
      id: 'ord-1',
      orderType: 'dine_in',
      paymentStatus: 'paid',
    ),
    lines: [
      ReceiptLine(
        sn: 1,
        nameEn: 'Momo',
        quantity: 2,
        unitPrice: Decimal.parse('120'),
        lineTotal: Decimal.parse('240'),
      ),
    ],
    totals: ReceiptTotals(
      gross: Decimal.parse('240'),
      discount: Decimal.zero,
      loyaltyDiscount: Decimal.zero,
      taxable: Decimal.parse('240'),
      vatPercentage: Decimal.zero,
      vatAmount: Decimal.zero,
      grandTotal: Decimal.parse('240'),
      grandTotalInWords: 'Two hundred forty rupees only',
    ),
    currency: 'NPR',
  );

  group('ReceiptPrinter never throws into the settle flow', () {
    test('reports failure instead of throwing when no printer is configured',
        () async {
      final printer = ReceiptPrinter(
        profileOf: () => null,
        transportFor: (_) => FakePrinterTransport(),
      );

      final result = await printer.printInvoice(doc);

      expect(result.ok, isFalse);
      expect(result.message, contains('No printer configured'));
    });

    test('reports failure instead of throwing when the printer is offline',
        () async {
      final printer = ReceiptPrinter(
        profileOf: () => profile,
        transportFor: (_) => FakePrinterTransport(available: false),
      );

      final result = await printer.printInvoice(doc);

      expect(result.ok, isFalse);
      expect(result.message, isNotNull);
    });

    test('refuses a USB job with an actionable message, not a cable hunt',
        () async {
      // PrintJobRunner PRESERVES a PrintException's message but flattens
      // anything else to "Could not reach the printer." — which would send a
      // cashier looking for a loose cable when USB is simply not implemented.
      // usb.dart therefore throws PrintException, not UnimplementedError, so the
      // real reason survives and names the transport that works instead.
      final printer = ReceiptPrinter(
        profileOf: () => profile.copyWith(connection: PrinterConnection.usb),
        transportFor: (_) => const UsbPrinterTransport(),
      );

      final result = await printer.printInvoice(doc);

      expect(result.ok, isFalse);
      expect(result.message, contains('not implemented'));
      expect(result.message, contains('System driver'));
      expect(result.message, isNot(contains('Could not reach the printer')));
    });

    test('reports failure, not an exception, when a transport explodes',
        () async {
      final printer = ReceiptPrinter(
        profileOf: () => profile,
        transportFor: (_) => _ExplodingTransport(),
      );

      final result = await printer.printInvoice(doc);

      // PrintJobRunner catches this itself and reports its generic message.
      // What matters for the money invariant is that nothing THREW.
      expect(result.ok, isFalse);
      expect(result.message, isNotNull);
    });

    test('disposes the transport even when the job fails', () async {
      // A leaked transport holds a socket or a COM port open, and the next
      // receipt cannot acquire it — one jam would block the rest of the shift.
      final transport = _ExplodingTransport();
      final printer = ReceiptPrinter(
        profileOf: () => profile,
        transportFor: (_) => transport,
      );

      await printer.printInvoice(doc);

      expect(transport.disposed, isTrue);
    });
  });

  group('drawer discipline', () {
    test('a cash sale on a drawer-wired station pulses the drawer', () async {
      final transport = FakePrinterTransport();
      final printer = ReceiptPrinter(
        profileOf: () => profile.copyWith(kicksDrawer: true),
        transportFor: (_) => transport,
      );

      await printer.printInvoice(doc, openDrawer: true);

      expect(_containsDrawerKick(transport.lastJob), isTrue);
    });

    test('a non-cash sale never pulses the drawer', () async {
      final transport = FakePrinterTransport();
      final printer = ReceiptPrinter(
        profileOf: () => profile.copyWith(kicksDrawer: true),
        transportFor: (_) => transport,
      );

      await printer.printInvoice(doc, openDrawer: false);

      expect(_containsDrawerKick(transport.lastJob), isFalse);
    });

    test('a cash sale on a station with no drawer does not pulse', () async {
      // The station wiring wins over the caller: pulsing here would fire the
      // command at a printer whose drawer belongs to a different till.
      final transport = FakePrinterTransport();
      final printer = ReceiptPrinter(
        profileOf: () => profile.copyWith(kicksDrawer: false),
        transportFor: (_) => transport,
      );

      await printer.printInvoice(doc, openDrawer: true);

      expect(_containsDrawerKick(transport.lastJob), isFalse);
    });
  });

  group('paper width', () {
    test('a 58mm profile renders a narrower slip than an 80mm one', () async {
      Future<int> lengthFor(int columns) async {
        final transport = FakePrinterTransport();
        final printer = ReceiptPrinter(
          profileOf: () => profile.copyWith(paperColumns: columns),
          transportFor: (_) => transport,
        );
        await printer.printInvoice(doc);
        return transport.lastJob.length;
      }

      expect(await lengthFor(32), lessThan(await lengthFor(48)));
    });
  });

  group('KOT', () {
    test('prints one copy even when the station prints two invoice copies',
        () async {
      final transport = FakePrinterTransport();
      final printer = ReceiptPrinter(
        profileOf: () => profile.copyWith(copies: 2),
        transportFor: (_) => transport,
      );

      await printer.printKot(
        order: Order.fromJson(const {
          'id': 'ord-1',
          'order_number': '1',
          'status': 'confirmed',
          'items': <Map<String, dynamic>>[],
        }),
        printedAt: DateTime.utc(2026, 8, 3, 10),
      );

      expect(transport.jobCount, 1);
    });
  });
}

/// `ESC p 0 50 50` — the drawer pulse.
bool _containsDrawerKick(Uint8List bytes) {
  const kick = [0x1B, 0x70, 0x00, 0x32, 0x32];
  for (var i = 0; i + kick.length <= bytes.length; i++) {
    var match = true;
    for (var j = 0; j < kick.length; j++) {
      if (bytes[i + j] != kick[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

/// Fails in a way [PrintJobRunner] does not anticipate.
class _ExplodingTransport implements PrinterTransport {
  var disposed = false;

  @override
  Future<bool> isAvailable(PrinterProfile profile) async => true;

  @override
  Future<void> send(PrinterProfile profile, Uint8List bytes) async =>
      throw StateError('driver exploded');

  @override
  Future<void> dispose() async => disposed = true;
}
