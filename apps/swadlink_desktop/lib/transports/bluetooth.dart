import 'dart:ffi';
import 'dart:typed_data';

import 'package:ffi/ffi.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:win32/win32.dart';

/// Bluetooth thermal printer over Classic Serial Port Profile (SPP).
///
/// Handheld tableside printers (Epson TM-P, Star SM-series, the Xprinter
/// handhelds) pair as Bluetooth CLASSIC SPP devices, not BLE GATT peripherals.
/// `flutter_blue_plus` — the only maintained Flutter Bluetooth plugin — states
/// outright that Bluetooth Classic devices "cannot be connected to by
/// FlutterBluePlus", and its Windows backend is BLE-only. So the plugin route
/// is closed.
///
/// What IS available: when Windows pairs an SPP device it creates an outgoing
/// virtual COM port for it (Settings → Bluetooth → More Bluetooth options →
/// COM Ports). Writing ESC/POS bytes to that port is an ordinary serial write,
/// which `CreateFile` + `SetCommState` + `WriteFile` handle — all verified
/// present in win32 6.3.0. That is what this transport does.
///
/// [PrinterProfile.address] is therefore a COM PORT, e.g. `COM5`, and NOT a MAC
/// address. Ports above COM9 need the `\\.\` prefix, which [_devicePath] adds.
///
/// VERIFIABILITY — read this before trusting a green test:
///   * Opening a nonexistent port fails deterministically and IS tested.
///   * Pairing itself is NOT automated here. A future session could enumerate
///     paired devices via `BluetoothFindFirstDevice` (bthprops.cpl) to turn a
///     MAC into a port number; today the operator reads the port from Windows.
///   * NO ONE HAS RUN THIS AGAINST A REAL BLUETOOTH PRINTER. The byte path is
///     the same as any serial write, but round-trip on hardware is unproven.
///     See windows/bluetooth/README.md.
class BluetoothPrinterTransport implements PrinterTransport {
  const BluetoothPrinterTransport();

  /// SPP printers are almost universally 9600 8N1. A mismatch does not error —
  /// it prints garbage — so this is worth stating rather than defaulting.
  static const _baudRate = 9600;

  /// Bluetooth SPP round-trip is slow and the radio may be re-associating.
  static const _writeTimeoutMs = 8000;

  @override
  Future<bool> isAvailable(PrinterProfile profile) async {
    if (profile.address.trim().isEmpty) return false;
    return using((arena) {
      final handle = _open(arena, profile.address);
      if (handle == null) return false;
      CloseHandle(handle);
      return true;
    });
  }

  @override
  Future<void> send(PrinterProfile profile, Uint8List bytes) async {
    if (bytes.isEmpty) return;
    if (profile.address.trim().isEmpty) {
      throw PrintException(
        'No COM port configured for the Bluetooth printer "${profile.label}". '
        'Pair the printer in Windows, then enter its outgoing port (e.g. COM5).',
        profile: profile,
      );
    }

    using((arena) {
      final handle = _open(arena, profile.address);
      if (handle == null) {
        throw PrintException(
          'Cannot open ${profile.address} for the Bluetooth printer '
          '"${profile.label}" (error 0x${GetLastError().toRadixString(16)}). '
          'Check the printer is paired and powered on — Windows only opens the '
          'port when the radio link is up.',
          profile: profile,
        );
      }

      try {
        _configure(arena, handle, profile);

        final buffer = bytes.toNative(allocator: arena);
        final written = arena<Uint32>();
        final ok = WriteFile(handle, buffer, bytes.length, written, null);

        // A short write means the link dropped mid-receipt. Silent truncation
        // would hand the customer half a bill.
        if (!ok.value || written.value != bytes.length) {
          throw PrintException(
            'Wrote ${written.value} of ${bytes.length} bytes to '
            '${profile.address} (error 0x${ok.error.toRadixString(16)}).',
            profile: profile,
          );
        }

        // Serial writes land in a driver buffer. Without this flush, closing
        // the handle can discard the tail of the receipt — including the cut.
        FlushFileBuffers(handle);
      } finally {
        CloseHandle(handle);
      }
    });
  }

  /// Opens the port, or returns null if it cannot be opened.
  HANDLE? _open(Arena arena, String port) {
    final result = CreateFile(
      arena.pcwstr(_devicePath(port)),
      GENERIC_WRITE,
      // A serial port is exclusive: no sharing, or two jobs interleave bytes
      // and produce one unreadable slip.
      FILE_SHARE_NONE,
      null,
      OPEN_EXISTING,
      FILE_ATTRIBUTE_NORMAL,
      null,
    );
    final handle = result.value;
    if (handle.address == INVALID_HANDLE_VALUE.address || handle.isNull) {
      return null;
    }
    return handle;
  }

  /// `COM5` → `\\.\COM5`.
  ///
  /// Ports numbered 10 and above CANNOT be opened by bare name — the DOS device
  /// namespace only reaches COM1-COM9. Bluetooth routinely allocates COM12+, so
  /// omitting this prefix is a bug that only appears on some machines.
  static String _devicePath(String port) {
    final trimmed = port.trim();
    if (trimmed.startsWith(r'\\.\')) return trimmed;
    return r'\\.\' + trimmed;
  }

  void _configure(Arena arena, HANDLE handle, PrinterProfile profile) {
    final dcb = arena<DCB>();
    dcb.ref.DCBlength = sizeOf<DCB>();

    // Read the driver's current state and amend it rather than filling a DCB
    // from scratch: the flow-control bitfield has defaults that matter, and a
    // zeroed DCB deadlocks on printers that assert hardware flow control.
    if (!GetCommState(handle, dcb).value) {
      throw PrintException(
        'Cannot read serial settings for ${profile.address} '
        '(error 0x${GetLastError().toRadixString(16)}).',
        profile: profile,
      );
    }

    dcb.ref
      ..BaudRate = _baudRate
      ..ByteSize = 8
      ..Parity = NOPARITY
      ..StopBits = ONESTOPBIT;

    if (!SetCommState(handle, dcb).value) {
      throw PrintException(
        'Cannot configure ${profile.address} at $_baudRate 8N1 '
        '(error 0x${GetLastError().toRadixString(16)}).',
        profile: profile,
      );
    }

    // Without an explicit write timeout a stalled Bluetooth link blocks
    // WriteFile forever, freezing the till mid-sale.
    final timeouts = arena<COMMTIMEOUTS>();
    timeouts.ref
      ..WriteTotalTimeoutConstant = _writeTimeoutMs
      ..WriteTotalTimeoutMultiplier = 0;
    SetCommTimeouts(handle, timeouts);
  }

  @override
  Future<void> dispose() async {
    // Stateless — each job opens and closes its own handle. Holding the port
    // open would block every other app, and Windows drops the SPP link when the
    // printer sleeps anyway.
  }
}
