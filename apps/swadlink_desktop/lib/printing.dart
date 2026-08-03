import 'dart:convert';
import 'dart:typed_data';

import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_core/swadlink_core.dart';

import 'transports/transports.dart';

/// Returns the transport that can actually talk to [connection].
///
/// Construction never throws — the two unimplemented transports fail when a job
/// is sent, not when they are built, so the config screen can display any
/// profile without exploding.
PrinterTransport transportFor(PrinterConnection connection) =>
    switch (connection) {
      PrinterConnection.network => const NetworkPrinterTransport(),
      PrinterConnection.systemDriver => const SystemDriverPrinterTransport(),
      PrinterConnection.usb => const UsbPrinterTransport(),
      PrinterConnection.bluetooth => const BluetoothPrinterTransport(),
    };

/// Persists the station's printer profile.
///
/// One profile per station for now. Multi-printer routing (a KOT printer in the
/// kitchen plus a bill printer at the counter) is Phase 3B's problem; the key is
/// already namespaced so a list can replace it without a migration.
class PrinterProfileStore {
  const PrinterProfileStore(this._prefs);

  final SharedPreferences _prefs;

  static const _key = 'printerProfile';

  PrinterProfile? load() {
    final raw = _prefs.getString(_key);
    if (raw == null || raw.isEmpty) return null;
    try {
      final json = jsonDecode(raw);
      if (json is! Map<String, dynamic>) return null;
      return PrinterProfile.fromJson(json);
    } on FormatException {
      // A corrupt profile must not brick the config screen — the cashier can
      // just re-enter it.
      return null;
    }
  }

  Future<void> save(PrinterProfile profile) =>
      _prefs.setString(_key, jsonEncode(profile.toJson()));

  Future<void> clear() => _prefs.remove(_key);
}

/// Prints receipts, and never lets a printer fault undo a sale.
///
/// Every method returns a [PrintResult] instead of throwing. That is the whole
/// design: a bill is settled in the database (or the outbox) BEFORE it is
/// printed, so by the time these methods run the customer has already paid.
/// Propagating a printer exception up into the settle flow would let a paper jam
/// roll back a completed payment — which is precisely the failure
/// [PrintJobRunner] was written to prevent.
class ReceiptPrinter {
  const ReceiptPrinter({
    required this.profileOf,
    required this.transportFor,
  });

  /// The station's configured printer, read at print time rather than captured,
  /// so a profile saved mid-shift takes effect on the next receipt.
  final PrinterProfile? Function() profileOf;

  final PrinterTransport Function(PrinterConnection) transportFor;

  /// Prints a customer invoice.
  ///
  /// [openDrawer] should be true only for a cash settlement — kicking the till
  /// open for a wallet payment is a security problem in a busy cafe.
  Future<PrintResult> printInvoice(
    ReceiptDocument doc, {
    bool openDrawer = false,
    bool isReprint = false,
  }) {
    final profile = profileOf();
    if (profile == null) {
      return Future.value(PrintResult.failure(
        message: 'No printer configured. Open Printer config and set one up.',
      ));
    }
    final renderer = ReceiptRenderer(paper: _paperFor(profile));
    return _run(
      profile,
      renderer.renderInvoice(
        doc,
        // Respect BOTH the caller and the station wiring: a cash sale on a till
        // whose drawer is wired elsewhere must not pulse this printer.
        openDrawer: openDrawer && profile.kicksDrawer,
        isReprint: isReprint,
      ),
    );
  }

  /// Prints a kitchen ticket. Never opens the drawer.
  Future<PrintResult> printKot({
    required Order order,
    required DateTime printedAt,
    String? kotNumber,
    bool isReprint = false,
  }) {
    final profile = profileOf();
    if (profile == null) {
      return Future.value(
          PrintResult.failure(message: 'No printer configured.'));
    }
    return _run(
      // A KOT is one copy regardless of how many invoice copies the cafe prints:
      // the kitchen does not need a duplicate, and paper is not free.
      profile.copyWith(copies: 1),
      const ReceiptRenderer().renderKot(
        order: order,
        printedAt: printedAt,
        kotNumber: kotNumber,
        isReprint: isReprint,
      ),
    );
  }

  Future<PrintResult> printSelfTest() {
    final profile = profileOf();
    if (profile == null) {
      return Future.value(
          PrintResult.failure(message: 'No printer configured.'));
    }
    return _run(profile, buildTestReceipt(profile));
  }

  Future<PrintResult> _run(PrinterProfile profile, Uint8List bytes) async {
    // Each transport reports its own failure reason as a PrintException, which
    // PrintJobRunner preserves verbatim. Anything else it flattens into
    // "Could not reach the printer." — which would send a cashier hunting for a
    // loose cable when the real problem is a transport that was never
    // implemented. That is why usb.dart throws PrintException rather than
    // UnimplementedError, and why there is no per-transport special case here.
    PrinterTransport? transport;
    try {
      transport = transportFor(profile.connection);
      return await PrintJobRunner(transport).runCopies(profile, bytes);
    } catch (e) {
      // Defence in depth, deliberately broad. PrintJobRunner already catches
      // everything `send` can throw — its `catch (e)` is untyped, so it takes
      // Error as well as Exception — meaning this only fires if constructing the
      // transport itself fails. It exists so a later change to PrintJobRunner's
      // catch clause cannot turn a paper jam into a voided sale.
      return PrintResult.failure(message: 'Print failed: $e');
    } finally {
      // Always release the socket / COM port / printer handle. A leaked one
      // blocks the next receipt, so a single jam would take out the shift.
      await transport?.dispose();
    }
  }

  static PaperWidth _paperFor(PrinterProfile profile) =>
      profile.paperColumns <= PaperWidth.mm58.columns
          ? PaperWidth.mm58
          : PaperWidth.mm80;
}

/// Builds the bytes for a printer self-test.
///
/// Deliberately exercises the parts of a real receipt that break first on a
/// misconfigured printer: column width (the rule and the right-aligned row),
/// emphasis, the codepage, the feed and the cut. If those land correctly, a
/// bill will too.
Uint8List buildTestReceipt(PrinterProfile profile) {
  final paper = profile.paperColumns <= PaperWidth.mm58.columns
      ? PaperWidth.mm58
      : PaperWidth.mm80;
  final b = EscPosBuilder(paper)
    ..reset()
    ..raw(EscPos.codepage(profile.codepage))
    ..centered('SwadLink', bold: true, doubleSize: true)
    ..centered('Printer self-test')
    ..blank()
    ..rule()
    ..row('Printer', profile.label)
    ..row('Transport', profile.connection.label)
    ..row('Address', profile.address)
    ..row('Columns', '${paper.columns}')
    ..rule()
    ..itemRow(quantity: 2, name: 'Alignment check', amount: '100.00')
    ..row('TOTAL', '200.00', bold: true)
    ..blank()
    ..centered('If this slip is readable and cut,')
    ..centered('the printer is configured correctly.')
    ..feedAndCut();

  if (profile.kicksDrawer) b.kickDrawer();
  return b.build();
}
