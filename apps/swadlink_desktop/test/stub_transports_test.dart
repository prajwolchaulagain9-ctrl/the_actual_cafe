import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_desktop/transports/transports.dart';

/// Tests for the three transports that CANNOT be fully verified on this machine.
///
/// Read the group names literally. None of these assert that anything printed;
/// they assert how each transport FAILS, which is the only honest guarantee
/// available without a printer, libusb, or a WinRT SPP binding.
void main() {
  PrinterProfile profile(PrinterConnection connection, String address) =>
      PrinterProfile(
        id: 'test',
        label: 'Test printer',
        connection: connection,
        address: address,
      );

  final bytes = Uint8List.fromList([0x1B, 0x40]);

  group('UsbPrinterTransport — NOT IMPLEMENTED, no native dependency shipped',
      () {
    const transport = UsbPrinterTransport();
    final p = profile(PrinterConnection.usb, 'USB001');

    test('send throws PrintException naming the working alternative', () async {
      // PrintException rather than UnimplementedError deliberately:
      // PrintJobRunner preserves a PrintException's message and flattens
      // everything else into a generic "could not reach the printer", which
      // would send a cashier to check a cable that is not the problem.
      await expectLater(
        transport.send(p, bytes),
        throwsA(
          isA<PrintException>().having(
            (e) => e.message,
            'message',
            allOf(
              contains('not implemented'),
              // The cafe's USB printer almost certainly works through the
              // spooler, so the message must say so.
              contains('System driver'),
              contains('windows/usb/README.md'),
            ),
          ),
        ),
      );
    });

    test('isAvailable reports false rather than throwing', () async {
      // The config screen calls this to decide whether to warn; it must not have
      // to catch. False is also honest — a transport that cannot print is not
      // available.
      expect(await transport.isAvailable(p), isFalse);
    });
  });

  group('BluetoothPrinterTransport — serial path only, hardware NOT verified',
      () {
    const transport = BluetoothPrinterTransport();

    // A COM port number high enough that no real machine has it paired. The
    // address is a PORT, not a MAC — that distinction is the most common
    // misconfiguration for this transport.
    final absent = profile(PrinterConnection.bluetooth, 'COM231');

    test('isAvailable is false for a COM port that does not exist', () async {
      expect(await transport.isAvailable(absent), isFalse);
    });

    test('isAvailable is false for an empty address', () async {
      expect(
        await transport.isAvailable(profile(PrinterConnection.bluetooth, '  ')),
        isFalse,
      );
    });

    test('send throws PrintException for a COM port that does not exist',
        () async {
      // Proves the CreateFile binding is wired and errors are surfaced. Proves
      // nothing about a real printer — see windows/bluetooth/README.md.
      await expectLater(
        transport.send(absent, bytes),
        throwsA(
          isA<PrintException>()
              .having((e) => e.message, 'message', contains('COM231')),
        ),
      );
    });

    test('send tells the operator to enter a COM port when none is configured',
        () async {
      await expectLater(
        transport.send(profile(PrinterConnection.bluetooth, ''), bytes),
        throwsA(
          isA<PrintException>()
              .having((e) => e.message, 'message', contains('COM')),
        ),
      );
    });

    test('a MAC address is rejected rather than silently dialled', () async {
      // Entering a MAC is the expected mistake. It must fail loudly.
      await expectLater(
        transport.send(profile(PrinterConnection.bluetooth, '00:11:22:33:44:55'),
            bytes),
        throwsA(isA<PrintException>()),
      );
    });
  });

  group('SystemDriverPrinterTransport — spooler only, ink NOT verifiable', () {
    const transport = SystemDriverPrinterTransport();

    test('isAvailable is false for a printer name Windows does not have',
        () async {
      expect(
        await transport
            .isAvailable(profile(PrinterConnection.systemDriver, 'no-such-printer-9db1f')),
        isFalse,
      );
    });

    test('isAvailable is false for an empty printer name', () async {
      expect(
        await transport.isAvailable(profile(PrinterConnection.systemDriver, '  ')),
        isFalse,
      );
    });

    test('send throws PrintException for a printer name Windows does not have',
        () async {
      // This is the real spooler saying no — OpenPrinter is genuinely called.
      // It proves the FFI binding is wired correctly, and nothing more.
      await expectLater(
        transport.send(
            profile(PrinterConnection.systemDriver, 'no-such-printer-9db1f'), bytes),
        throwsA(
          isA<PrintException>().having(
            (e) => e.message,
            'message',
            contains('no-such-printer-9db1f'),
          ),
        ),
      );
    });

    test('send throws PrintException when no printer name is configured',
        () async {
      await expectLater(
        transport.send(profile(PrinterConnection.systemDriver, ''), bytes),
        throwsA(isA<PrintException>()),
      );
    });
  });
}
