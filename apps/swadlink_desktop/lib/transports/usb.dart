import 'dart:typed_data';

import 'package:swadlink_core/swadlink_core.dart';

/// USB thermal printer, driven with raw ESC/POS over a bulk endpoint.
///
/// STATUS: NOT IMPLEMENTED.
///
/// Raw USB printing on Windows requires dart:ffi → `libusb-1.0.dll`, which is
/// not available as a Flutter plugin (`pub.dev/packages/flutter_libusb` is a
/// 404) and is not vendored here. See windows/usb/README.md for what a future
/// session must add — and for why [SystemDriverPrinterTransport] already prints
/// to USB printers through the driver the cafe has installed, which is the
/// better path anyway.
///
/// Throws [PrintException] rather than [UnimplementedError] deliberately.
/// `PrintJobRunner` preserves a `PrintException`'s message and discards anything
/// else in favour of a generic "Could not reach the printer" — which would send a
/// cashier to check a cable for a problem that is not the cable. This way the
/// real reason reaches the person who has to act on it.
class UsbPrinterTransport implements PrinterTransport {
  const UsbPrinterTransport();

  static const _reason =
      'USB printing is not implemented: it needs a bundled libusb-1.0.dll and '
      'a Dart FFI binding to claim a bulk endpoint. Use the System driver '
      'transport instead — it sends the same raw ESC/POS bytes through the '
      'Windows driver and works with USB printers. See windows/usb/README.md.';

  /// Not available, rather than an error.
  ///
  /// A transport that cannot print is genuinely unavailable, and the config
  /// screen calls this to decide whether to warn — it must not have to catch.
  @override
  Future<bool> isAvailable(PrinterProfile profile) async => false;

  @override
  Future<void> send(PrinterProfile profile, Uint8List bytes) =>
      Future.error(PrintException(_reason, profile: profile));

  @override
  Future<void> dispose() async {}
}
