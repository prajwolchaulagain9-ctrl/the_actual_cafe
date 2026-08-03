import 'dart:io';
import 'dart:typed_data';

import 'package:swadlink_core/swadlink_core.dart';

/// Ethernet/WiFi ESC/POS printer on port 9100.
///
/// Pure Dart TCP (`dart:io` `Socket`) — no Flutter plugin, no native code.
/// Kitchen printers in cafes overwhelmingly listen on `host:9100` and accept
/// one job per TCP connection, then expect the peer to close.
///
/// The ONLY transport of the four in `PrinterConnection` that is fully
/// verifiable on this machine without real hardware: bind a `ServerSocket`
/// in the test on `127.0.0.1:0`, point a [PrinterProfile] at it, and assert
/// the bytes that arrive match `EscPos` output exactly. The other three
/// transports (see `usb.dart`, `bluetooth.dart`, `system_driver.dart`) are
/// limited by what the OS/driver does after we hand bytes over.
class NetworkPrinterTransport implements PrinterTransport {
  // `const` so tests and the shell can share one instance; this transport is
  // stateless — every `send` opens and closes its own socket.
  const NetworkPrinterTransport();

  /// Per-connection timeout. 9100 printers accept-then-close; anything longer
  /// means the printer is off or the address/profile is wrong.
  static const _timeout = Duration(seconds: 5);

  @override
  Future<bool> isAvailable(PrinterProfile profile) async {
    try {
      final socket = await _connect(profile);
      await socket.close();
      return true;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> send(PrinterProfile profile, Uint8List bytes) async {
    Socket? socket;
    try {
      socket = await _connect(profile);
      socket.add(bytes);
      // `flush()` waits until the kernel accepted the bytes into its send
      // buffer — NOT until the printer's stepper consumed them. On local
      // 9100 that distinction is cosmetic, but it's documented here because
      // the same is NOT true of the bluetooth transport later.
      await socket.flush();
    } on SocketException catch (e) {
      throw PrintException(
        'Network printer ${profile.address} unreachable: ${e.message}',
        profile: profile,
        cause: e,
      );
    } finally {
      // Always half-close. The printer waits for FIN to know the job ended;
      // leaving the socket hanging makes it time out mid-receipt.
      await socket?.close();
      socket?.destroy();
    }
  }

  Future<Socket> _connect(PrinterProfile profile) {
    final (host, port) = _parseAddress(profile.address);
    return Socket.connect(host, port, timeout: _timeout);
  }

  (String, int) _parseAddress(String address) {
    final i = address.lastIndexOf(':');
    if (i <= 0 || i == address.length - 1) {
      throw PrintException(
        'Invalid network address "$address" — expected host:port, e.g. 192.168.1.50:9100',
      );
    }
    final host = address.substring(0, i);
    final port = int.tryParse(address.substring(i + 1));
    if (port == null || port < 1 || port > 65535) {
      throw PrintException(
        'Invalid port in "$address" — expected 1-65535, typically 9100',
      );
    }
    return (host, port);
  }

  @override
  Future<void> dispose() async {
    // Stateless — nothing held between jobs.
  }
}
