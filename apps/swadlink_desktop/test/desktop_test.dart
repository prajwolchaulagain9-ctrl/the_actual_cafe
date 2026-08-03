import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_desktop/main.dart';
import 'package:swadlink_desktop/printing.dart';
import 'package:swadlink_desktop/providers.dart';
import 'package:swadlink_desktop/transports/transports.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('backend host', () {
    // The waiter app shipped a bug where RealtimeService received the /api/v1
    // REST base. Socket.io attaches at the root, so live updates silently never
    // arrived — login worked, orders submitted, and only notifications were
    // missing. Pinned here so the desktop app cannot repeat it.
    test('REST base carries /api/v1, socket origin does not', () {
      expect(apiBaseUrl, endsWith('/api/v1'));
      expect(socketOrigin, isNot(contains('/api/v1')));
      expect(apiBaseUrl, startsWith(socketOrigin));
    });
  });

  group('transportFor', () {
    test('maps every PrinterConnection to a transport', () {
      // A switch over the enum means adding a fifth connection breaks the build
      // rather than silently falling through to a default.
      expect(transportFor(PrinterConnection.network),
          isA<NetworkPrinterTransport>());
      expect(transportFor(PrinterConnection.systemDriver),
          isA<SystemDriverPrinterTransport>());
      expect(transportFor(PrinterConnection.usb), isA<UsbPrinterTransport>());
      expect(transportFor(PrinterConnection.bluetooth),
          isA<BluetoothPrinterTransport>());
    });

    test('constructing an unimplemented transport does not throw', () {
      // Construction must be safe so the config screen can display a profile
      // for a transport that cannot print. The failure belongs at send().
      expect(() => transportFor(PrinterConnection.usb), returnsNormally);
      expect(() => transportFor(PrinterConnection.bluetooth), returnsNormally);
    });
  });

  group('PrinterProfileStore', () {
    setUp(() => SharedPreferences.setMockInitialValues({}));

    test('round-trips a profile through SharedPreferences', () async {
      final prefs = await SharedPreferences.getInstance();
      final store = PrinterProfileStore(prefs);
      const profile = PrinterProfile(
        id: 'station',
        label: 'Counter',
        connection: PrinterConnection.network,
        address: '192.168.1.50:9100',
        paperColumns: 32,
        copies: 2,
        kicksDrawer: true,
        codepage: 16,
      );

      await store.save(profile);
      final loaded = store.load()!;

      expect(loaded.label, 'Counter');
      expect(loaded.connection, PrinterConnection.network);
      expect(loaded.address, '192.168.1.50:9100');
      expect(loaded.paperColumns, 32);
      expect(loaded.copies, 2);
      expect(loaded.kicksDrawer, isTrue);
      expect(loaded.codepage, 16);
    });

    test('returns null when nothing is saved', () async {
      final prefs = await SharedPreferences.getInstance();
      expect(PrinterProfileStore(prefs).load(), isNull);
    });

    test('survives a corrupt stored profile instead of bricking the screen',
        () async {
      SharedPreferences.setMockInitialValues({'printerProfile': 'not json{'});
      final prefs = await SharedPreferences.getInstance();
      expect(PrinterProfileStore(prefs).load(), isNull);
    });
  });

  group('buildTestReceipt', () {
    const profile = PrinterProfile(
      id: 'station',
      label: 'Counter',
      connection: PrinterConnection.network,
      address: '192.168.1.50:9100',
    );

    test('respects the configured paper width', () {
      final narrow = buildTestReceipt(
          profile.copyWith(paperColumns: PaperWidth.mm58.columns));
      final wide = buildTestReceipt(
          profile.copyWith(paperColumns: PaperWidth.mm80.columns));
      // The 80mm slip has more columns per rule line, so it is strictly longer.
      expect(wide.length, greaterThan(narrow.length));
    });

    test('appends a drawer kick only when the station has one wired', () {
      final without = buildTestReceipt(profile);
      final with_ = buildTestReceipt(profile.copyWith(kicksDrawer: true));
      expect(with_.length, greaterThan(without.length));
      // ESC p 0 50 50 — the drawer pulse, last on the wire so the till opens
      // after the slip is cut.
      expect(with_.sublist(with_.length - 5),
          equals([EscPos.esc, 0x70, 0, 0x32, 0x32]));
      expect(without.sublist(without.length - 5),
          isNot(equals([EscPos.esc, 0x70, 0, 0x32, 0x32])));
    });
  });

  group('PrinterConfigScreen', () {
    setUp(() => SharedPreferences.setMockInitialValues({}));

    /// Pumps just the printer-config screen.
    ///
    /// Deliberately NOT the whole app: SwadlinkDesktopApp starts the sync
    /// coordinator and opens a SQLite file, neither of which belongs in a widget
    /// test about a form.
    Future<void> pumpConfig(WidgetTester tester, SharedPreferences prefs) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
          child: MaterialApp(
            theme: SwadTheme.light(),
            home: const PrinterConfigScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    testWidgets('renders and warns when an unimplemented transport is picked',
        (tester) async {
      final prefs = await SharedPreferences.getInstance();
      await pumpConfig(tester, prefs);

      expect(find.text('Printer config'), findsOneWidget);
      expect(find.text('Test print'), findsOneWidget);

      // No caveat for the transport that is fully verified.
      expect(find.textContaining('is not implemented'), findsNothing);
      expect(find.textContaining('not been verified'), findsNothing);

      await tester.tap(find.byType(DropdownButtonFormField<PrinterConnection>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('USB').last);
      await tester.pumpAndSettle();

      // The cashier learns USB cannot print HERE, not during a rush — and is
      // pointed at the transport that does work for the same hardware.
      expect(find.textContaining('USB printing is not implemented'),
          findsOneWidget);
      expect(find.textContaining('System driver'), findsWidgets);
    });

    testWidgets('warns that Bluetooth is unproven without claiming it is broken',
        (tester) async {
      final prefs = await SharedPreferences.getInstance();
      await pumpConfig(tester, prefs);

      await tester.tap(find.byType(DropdownButtonFormField<PrinterConnection>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Bluetooth').last);
      await tester.pumpAndSettle();

      // Bluetooth IS implemented (serial over the paired COM port) but has never
      // been run against hardware. Those are different claims; the UI must not
      // conflate them.
      expect(find.textContaining('not been verified'), findsOneWidget);
      expect(find.textContaining('is not implemented'), findsNothing);
      // And the address field must say COM port, not MAC — the expected mistake.
      expect(find.textContaining('COM5'), findsOneWidget);
    });
  });
}
