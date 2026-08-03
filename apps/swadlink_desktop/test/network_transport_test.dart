import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_desktop/printing.dart';
import 'package:swadlink_desktop/transports/transports.dart';

/// A stand-in for a 9100 thermal printer.
///
/// This is what makes the network transport the only one of the four that is
/// fully verifiable with no hardware: a real socket, real bytes, byte-exact
/// assertions.
class FakeThermalPrinter {
  FakeThermalPrinter._(this._server);

  final ServerSocket _server;
  final BytesBuilder _received = BytesBuilder();

  /// Completed jobs, where "completed" means the client closed the connection.
  var _jobsFinished = 0;
  final _jobWaiters = <int, Completer<void>>{};

  static Future<FakeThermalPrinter> bind() async {
    // Port 0 = let the OS pick. Hardcoding 9100 would collide with a real
    // printer driver on a dev machine and make this test flaky.
    final server = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
    final printer = FakeThermalPrinter._(server);
    server.listen((socket) {
      socket.listen(
        printer._received.add,
        // onDone fires only after every data event has been delivered, so the
        // buffer is complete here. Asserting before this point is the race that
        // makes socket tests flaky.
        onDone: () {
          printer._jobsFinished++;
          printer._settle();
          socket.destroy();
        },
        onError: (_) => socket.destroy(),
      );
    });
    return printer;
  }

  void _settle() {
    for (final entry in _jobWaiters.entries.toList()) {
      if (_jobsFinished >= entry.key && !entry.value.isCompleted) {
        entry.value.complete();
      }
    }
  }

  /// Resolves once [count] jobs have been fully received and closed.
  Future<void> awaitJobs(int count) {
    if (_jobsFinished >= count) return Future.value();
    final completer = _jobWaiters.putIfAbsent(count, Completer<void>.new);
    return completer.future.timeout(
      const Duration(seconds: 5),
      onTimeout: () => throw StateError(
        'Only $_jobsFinished of $count jobs reached the fake printer.',
      ),
    );
  }

  String get address => '${_server.address.address}:${_server.port}';

  /// Every byte the "printer" saw, in arrival order.
  Uint8List get bytes => Uint8List.fromList(_received.toBytes());

  Future<void> close() => _server.close();
}

void main() {
  group('NetworkPrinterTransport', () {
    late FakeThermalPrinter printer;

    setUp(() async => printer = await FakeThermalPrinter.bind());
    tearDown(() async => printer.close());

    PrinterProfile profileFor(String address, {int copies = 1}) =>
        PrinterProfile(
          id: 'test',
          label: 'Test printer',
          connection: PrinterConnection.network,
          address: address,
          copies: copies,
        );

    test('delivers the exact ESC/POS bytes to the printer socket', () async {
      final profile = profileFor(printer.address);
      final expected = buildTestReceipt(profile);

      await const NetworkPrinterTransport().send(profile, expected);
      await printer.awaitJobs(1);

      // Byte-for-byte, not "roughly the same length". A transport that mangles
      // one command byte prints a receipt that looks plausible and is wrong.
      expect(printer.bytes, equals(expected));
    });

    test('the delivered bytes start with ESC @ and end with a cut', () async {
      final profile = profileFor(printer.address);
      await const NetworkPrinterTransport()
          .send(profile, buildTestReceipt(profile));
      await printer.awaitJobs(1);

      final bytes = printer.bytes;
      // ESC @ — without the reset, a receipt inherits bold/alignment from
      // whatever the previous job left set.
      expect(bytes.sublist(0, 2), equals([EscPos.esc, 0x40]));
      // GS V 1 — partial cut, the last thing on the slip.
      expect(bytes.sublist(bytes.length - 3), equals([EscPos.gs, 0x56, 0x01]));
    });

    test('isAvailable is true for a listening printer', () async {
      expect(
        await const NetworkPrinterTransport()
            .isAvailable(profileFor(printer.address)),
        isTrue,
      );
    });

    test('isAvailable is false once the printer stops listening', () async {
      final profile = profileFor(printer.address);
      await printer.close();
      expect(
        await const NetworkPrinterTransport().isAvailable(profile),
        isFalse,
      );
    });

    test('send throws PrintException when nothing is listening', () async {
      final profile = profileFor(printer.address);
      await printer.close();
      await expectLater(
        const NetworkPrinterTransport().send(profile, Uint8List.fromList([1])),
        throwsA(isA<PrintException>()),
      );
    });

    test('a malformed address is rejected, not silently dialled', () async {
      for (final bad in ['192.168.1.50', 'no-port:', '192.168.1.50:abc', '192.168.1.50:0']) {
        await expectLater(
          const NetworkPrinterTransport()
              .send(profileFor(bad), Uint8List.fromList([1])),
          throwsA(isA<PrintException>()),
          reason: '"$bad" should be rejected as an address',
        );
      }
    });

    test('two copies arrive as two identical jobs, back to back', () async {
      final profile = profileFor(printer.address, copies: 2);
      final job = buildTestReceipt(profile);

      final result =
          await PrintJobRunner(const NetworkPrinterTransport()).runCopies(profile, job);

      expect(result.ok, isTrue);
      expect(result.partial, isFalse);
      await printer.awaitJobs(2);
      // Each copy is its own TCP connection (9100 printers accept one job per
      // connection), so the server sees the payload twice in sequence.
      expect(printer.bytes, equals(Uint8List.fromList([...job, ...job])));
    });
  });
}
