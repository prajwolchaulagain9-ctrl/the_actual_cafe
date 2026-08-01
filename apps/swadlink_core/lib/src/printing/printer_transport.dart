import 'dart:async';
import 'dart:typed_data';

/// How a printer is reached.
enum PrinterConnection {
  /// USB, driven with raw ESC/POS. The common case in Nepali cafes.
  usb('USB'),

  /// Ethernet/WiFi printer on port 9100. Pure Dart sockets, no plugin — the
  /// most reliable transport, and how a kitchen printer in another room is
  /// driven from the billing station.
  network('Network'),

  /// Bluetooth, for handheld printers used for tableside settlement.
  bluetooth('Bluetooth'),

  /// Rendered through the OS print driver. The guaranteed fallback for printers
  /// that deviate from ESC/POS — cheap unbranded units frequently do.
  systemDriver('System driver');

  const PrinterConnection(this.label);
  final String label;
}

/// A configured printer.
class PrinterProfile {
  const PrinterProfile({
    required this.id,
    required this.label,
    required this.connection,
    required this.address,
    this.paperColumns = 48,
    this.copies = 1,
    this.kicksDrawer = false,
    this.codepage = 0,
  });

  final String id;
  final String label;
  final PrinterConnection connection;

  /// USB device path, `host:port` for network, MAC for Bluetooth, or the OS
  /// printer name.
  final String address;

  final int paperColumns;

  /// Some cafes print two invoice copies (customer + file).
  final int copies;

  /// Whether this station's drawer is wired to this printer.
  final bool kicksDrawer;
  final int codepage;

  PrinterProfile copyWith({
    String? label,
    PrinterConnection? connection,
    String? address,
    int? paperColumns,
    int? copies,
    bool? kicksDrawer,
    int? codepage,
  }) =>
      PrinterProfile(
        id: id,
        label: label ?? this.label,
        connection: connection ?? this.connection,
        address: address ?? this.address,
        paperColumns: paperColumns ?? this.paperColumns,
        copies: copies ?? this.copies,
        kicksDrawer: kicksDrawer ?? this.kicksDrawer,
        codepage: codepage ?? this.codepage,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        'connection': connection.name,
        'address': address,
        'paper_columns': paperColumns,
        'copies': copies,
        'kicks_drawer': kicksDrawer,
        'codepage': codepage,
      };

  factory PrinterProfile.fromJson(Map<String, dynamic> json) => PrinterProfile(
        id: json['id'] as String? ?? '',
        label: json['label'] as String? ?? 'Printer',
        connection: PrinterConnection.values.firstWhere(
          (c) => c.name == json['connection'],
          orElse: () => PrinterConnection.usb,
        ),
        address: json['address'] as String? ?? '',
        paperColumns: json['paper_columns'] as int? ?? 48,
        copies: json['copies'] as int? ?? 1,
        kicksDrawer: json['kicks_drawer'] as bool? ?? false,
        codepage: json['codepage'] as int? ?? 0,
      );
}

/// A printing failure the cashier can act on.
class PrintException implements Exception {
  const PrintException(this.message, {this.profile, this.cause});
  final String message;
  final PrinterProfile? profile;
  final Object? cause;

  @override
  String toString() => 'PrintException: $message';
}

/// Sends bytes to a printer.
///
/// One interface, four implementations (USB / network / Bluetooth / OS driver),
/// so the renderer is written once and is transport-agnostic. The real
/// implementations need Flutter plugins and live in the desktop app;
/// [FakePrinterTransport] lets everything above this line be tested headlessly.
abstract class PrinterTransport {
  /// Whether the printer is reachable. Called before a job so the UI can warn
  /// rather than silently swallow a bill.
  Future<bool> isAvailable(PrinterProfile profile);

  Future<void> send(PrinterProfile profile, Uint8List bytes);

  Future<void> dispose();
}

/// Records what would have been printed.
///
/// Used by tests and by a desktop "preview" mode. Captures every job so an
/// assertion can check the exact bytes, and can simulate failure to exercise the
/// retry path.
class FakePrinterTransport implements PrinterTransport {
  FakePrinterTransport({this.available = true, this.failAfter});

  bool available;

  /// Fail every job after this many successes. Used to prove a print failure
  /// never loses a settled bill.
  int? failAfter;

  final List<Uint8List> jobs = [];
  int _sent = 0;

  @override
  Future<bool> isAvailable(PrinterProfile profile) async => available;

  @override
  Future<void> send(PrinterProfile profile, Uint8List bytes) async {
    if (!available) {
      throw PrintException('Printer offline', profile: profile);
    }
    if (failAfter != null && _sent >= failAfter!) {
      throw PrintException('Simulated printer failure', profile: profile);
    }
    _sent++;
    jobs.add(bytes);
  }

  @override
  Future<void> dispose() async {}

  Uint8List get lastJob => jobs.last;
  int get jobCount => jobs.length;
  void clear() {
    jobs.clear();
    _sent = 0;
  }
}

/// Sends a job to a printer, retrying transient failures.
///
/// Deliberately does NOT roll anything back on failure. A bill is settled in the
/// database before it is printed; if the paper jams, the sale still happened and
/// the cashier reprints. Coupling the two would mean a printer fault could void
/// a completed payment.
class PrintJobRunner {
  const PrintJobRunner(this.transport, {this.maxAttempts = 2});

  final PrinterTransport transport;
  final int maxAttempts;

  Future<PrintResult> run(PrinterProfile profile, Uint8List bytes) async {
    Object? lastError;
    for (var attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await transport.send(profile, bytes);
        return PrintResult.success(attempts: attempt);
      } catch (e) {
        lastError = e;
        // A second immediate attempt catches a transient USB hiccup; beyond
        // that the paper is out or the device is off, and retrying just delays
        // telling the cashier.
      }
    }
    return PrintResult.failure(
      message: lastError is PrintException
          ? lastError.message
          : 'Could not reach the printer.',
      attempts: maxAttempts,
    );
  }

  /// Prints the configured number of copies, reporting partial success.
  ///
  /// If copy 1 prints and copy 2 fails, the customer still has their receipt —
  /// that is a warning, not a failed sale.
  Future<PrintResult> runCopies(PrinterProfile profile, Uint8List bytes) async {
    var printed = 0;
    PrintResult? lastFailure;
    for (var i = 0; i < profile.copies; i++) {
      final result = await run(profile, bytes);
      if (result.ok) {
        printed++;
      } else {
        lastFailure = result;
      }
    }
    if (printed == profile.copies) {
      return PrintResult.success(attempts: printed);
    }
    if (printed > 0) {
      return PrintResult.partial(
        message: 'Printed $printed of ${profile.copies} copies.',
        copiesPrinted: printed,
      );
    }
    return lastFailure ??
        PrintResult.failure(message: 'Nothing printed.', attempts: 0);
  }
}

class PrintResult {
  const PrintResult._({
    required this.ok,
    required this.partial,
    this.message,
    this.attempts = 0,
    this.copiesPrinted = 0,
  });

  factory PrintResult.success({int attempts = 1}) => PrintResult._(
      ok: true, partial: false, attempts: attempts, copiesPrinted: attempts);

  factory PrintResult.failure({required String message, int attempts = 0}) =>
      PrintResult._(ok: false, partial: false, message: message, attempts: attempts);

  factory PrintResult.partial({
    required String message,
    required int copiesPrinted,
  }) =>
      PrintResult._(
          ok: true, partial: true, message: message, copiesPrinted: copiesPrinted);

  final bool ok;
  final bool partial;
  final String? message;
  final int attempts;
  final int copiesPrinted;
}
