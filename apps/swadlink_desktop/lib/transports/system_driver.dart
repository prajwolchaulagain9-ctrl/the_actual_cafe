import 'dart:ffi';
import 'dart:typed_data';

import 'package:ffi/ffi.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:win32/win32.dart';

/// Prints through the Windows spooler using the `RAW` data type.
///
/// `OpenPrinter` → `StartDocPrinter(pDatatype: 'RAW')` → `WritePrinter` hands
/// the EXACT bytes to the installed driver without rasterising them. That is the
/// correct path for an ESC/POS thermal printer that has a Windows driver
/// installed (Epson TM-T20, Star TSP100, the Xprinter clones) — the driver
/// forwards our bytes over whatever bus it owns, but does not re-render glyphs.
///
/// Deliberately NOT the `printing` package: that one takes a `pw.Document`,
/// rasterises it with pdfium and hands the driver a bitmap. On 58/80mm paper
/// that means half-width anti-aliased text and a wasted cut command. For raw
/// ESC/POS, `RAW` is the only correct datatype.
///
/// [PrinterProfile.address] is the OS printer NAME here (as shown in Windows
/// Settings → Printers & scanners), not a `host:port` or a device path.
///
/// VERIFIABILITY: testable only as far as the spooler. A test can assert that a
/// nonexistent printer name throws [PrintException], and that a real installed
/// printer accepts a job. Whether ink reached paper is NOT observable from
/// Dart — the test names say so explicitly.
class SystemDriverPrinterTransport implements PrinterTransport {
  const SystemDriverPrinterTransport();

  @override
  Future<bool> isAvailable(PrinterProfile profile) async {
    if (profile.address.trim().isEmpty) return false;
    return using((arena) {
      final phPrinter = arena<Pointer>();
      final opened = OpenPrinter(arena.pcwstr(profile.address), phPrinter, null);
      if (!opened.value) return false;
      ClosePrinter(PRINTER_HANDLE(phPrinter.value));
      return true;
    });
  }

  @override
  Future<void> send(PrinterProfile profile, Uint8List bytes) async {
    // `Uint8List.toNative` throws on an empty list, and a zero-byte spooler job
    // is meaningless anyway.
    if (bytes.isEmpty) return;
    if (profile.address.trim().isEmpty) {
      throw PrintException(
        'No Windows printer name configured for "${profile.label}".',
        profile: profile,
      );
    }

    // One arena for every native allocation in this job: the printer name, the
    // DOC_INFO_1 struct and its strings, the byte buffer and the written-counter
    // are all released when the scope exits — including on throw.
    using((arena) {
      final phPrinter = arena<Pointer>();
      final opened = OpenPrinter(arena.pcwstr(profile.address), phPrinter, null);
      if (!opened.value) {
        throw PrintException(
          'Cannot open Windows printer "${profile.address}" '
          '(error 0x${opened.error.toRadixString(16)}). Check the name in '
          'Settings → Printers & scanners.',
          profile: profile,
        );
      }

      final hPrinter = PRINTER_HANDLE(phPrinter.value);
      try {
        // pOutputFile is deliberately left NULL (the arena zeroes the struct):
        // a non-null value diverts the job into a file instead of the printer.
        final docInfo = arena<DOC_INFO_1>()
          ..ref.pDocName = arena.pwstr('SwadLink receipt')
          ..ref.pDatatype = arena.pwstr('RAW');

        final docId = StartDocPrinter(hPrinter, 1, docInfo);
        if (docId == 0) {
          throw PrintException(
            'The Windows spooler rejected the job for "${profile.address}" '
            '(StartDocPrinter failed, error '
            '0x${GetLastError().toRadixString(16)}).',
            profile: profile,
          );
        }

        try {
          if (!StartPagePrinter(hPrinter)) {
            throw PrintException(
              'StartPagePrinter failed for "${profile.address}" '
              '(error 0x${GetLastError().toRadixString(16)}).',
              profile: profile,
            );
          }

          final buffer = bytes.toNative(allocator: arena);
          final written = arena<Uint32>();
          final ok = WritePrinter(hPrinter, buffer, bytes.length, written);

          // A short write is a failure even when the call returns true —
          // otherwise the receipt is silently truncated, possibly mid-total.
          if (!ok || written.value != bytes.length) {
            throw PrintException(
              'Wrote ${written.value} of ${bytes.length} bytes to '
              '"${profile.address}" '
              '(error 0x${GetLastError().toRadixString(16)}).',
              profile: profile,
            );
          }

          EndPagePrinter(hPrinter);
        } finally {
          // Always close the document, even after a failed write: leaving it
          // open leaks a spooler job that blocks the next receipt.
          EndDocPrinter(hPrinter);
        }
      } finally {
        ClosePrinter(hPrinter);
      }
    });
  }

  @override
  Future<void> dispose() async {
    // Stateless — every job opens and closes its own printer handle.
  }
}
