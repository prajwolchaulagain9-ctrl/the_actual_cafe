import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import 'printing.dart';
import 'providers.dart';
import 'screens/desktop_shell.dart';
import 'screens/login_screen.dart';
import 'screens/pos_screen_wrapper.dart';
import 'screens/shift_summary_screen.dart';

/// REST base, for display and tests. The authoritative providers are
/// [apiBaseUrlProvider] and [socketOriginProvider] in providers.dart.
String get apiBaseUrl => '$swadlinkHost/api/v1';

/// Socket.io origin. Deliberately NOT the /api/v1 base — socket.io attaches at
/// the root, so handing it the REST base connects to the wrong path and live
/// updates silently never arrive. That bug shipped in the waiter app once.
String get socketOrigin => swadlinkHost;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();

  // The outbox lives beside the app's own data, not in temp: a settled bill
  // waiting to sync must survive a reboot and a disk cleanup.
  final dir = await getApplicationSupportDirectory();
  final dbFile = File(p.join(dir.path, 'swadlink_desktop.sqlite'));

  runApp(
    ProviderScope(
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        databaseFileProvider.overrideWithValue(dbFile),
      ],
      child: const SwadlinkDesktopApp(),
    ),
  );
}

class SwadlinkDesktopApp extends ConsumerStatefulWidget {
  const SwadlinkDesktopApp({super.key});

  @override
  ConsumerState<SwadlinkDesktopApp> createState() => _SwadlinkDesktopAppState();
}

class _SwadlinkDesktopAppState extends ConsumerState<SwadlinkDesktopApp> {
  @override
  void initState() {
    super.initState();
    // Start watching connectivity immediately: a till that boots offline must
    // know it, and one that boots online must drain whatever last night left
    // queued before the first customer of the day.
    ref.read(syncCoordinatorProvider).start();
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'SwadLink Billing',
        theme: SwadTheme.light(),
        darkTheme: SwadTheme.dark(),
        home: ref.watch(signedInProvider)
            ? const DesktopHome()
            : const LoginScreen(),
      );
}

/// The till's three surfaces: POS, today's shift, printer config.
class DesktopHome extends ConsumerWidget {
  const DesktopHome({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => DesktopShell(
        surfaces: [
          DesktopSurface(
            label: 'Billing',
            icon: Icons.point_of_sale_rounded,
            shortcut: LogicalKeyboardKey.f1,
            builder: (_) => const PosScreenWrapper(),
          ),
          DesktopSurface(
            label: 'Today',
            icon: Icons.insights_rounded,
            shortcut: LogicalKeyboardKey.f2,
            builder: (_) => const ShiftSummaryScreen(),
          ),
          DesktopSurface(
            label: 'Printer',
            icon: Icons.print_rounded,
            shortcut: LogicalKeyboardKey.f3,
            builder: (_) => const PrinterConfigScreen(),
          ),
        ],
        onSignOut: () async {
          await ref.read(apiClientProvider).clearSession();
          ref.read(signedInProvider.notifier).state = false;
        },
      );
}

/// Configures this station's printer and proves the print pipeline end to end.
class PrinterConfigScreen extends ConsumerStatefulWidget {
  const PrinterConfigScreen({super.key});

  @override
  ConsumerState<PrinterConfigScreen> createState() =>
      _PrinterConfigScreenState();
}

class _PrinterConfigScreenState extends ConsumerState<PrinterConfigScreen> {
  final _label = TextEditingController();
  final _address = TextEditingController();
  var _connection = PrinterConnection.network;
  var _paperColumns = PaperWidth.mm80.columns;
  var _copies = 1;
  var _kicksDrawer = false;
  var _busy = false;

  @override
  void initState() {
    super.initState();
    final saved = ref.read(printerProfileStoreProvider).load();
    if (saved != null) {
      _label.text = saved.label;
      _address.text = saved.address;
      _connection = saved.connection;
      _paperColumns = saved.paperColumns;
      _copies = saved.copies;
      _kicksDrawer = saved.kicksDrawer;
    } else {
      _label.text = 'Counter printer';
      _address.text = '192.168.1.50:9100';
    }
  }

  @override
  void dispose() {
    _label.dispose();
    _address.dispose();
    super.dispose();
  }

  PrinterProfile get _profile => PrinterProfile(
        id: 'station',
        label: _label.text.trim().isEmpty ? 'Printer' : _label.text.trim(),
        connection: _connection,
        address: _address.text.trim(),
        paperColumns: _paperColumns,
        copies: _copies,
        kicksDrawer: _kicksDrawer,
      );

  /// What `address` means changes per transport, and getting it wrong is the
  /// single most common misconfiguration.
  String get _addressHint => switch (_connection) {
        PrinterConnection.network => 'host:port — e.g. 192.168.1.50:9100',
        PrinterConnection.systemDriver =>
          'Windows printer name, exactly as in Settings → Printers',
        PrinterConnection.bluetooth =>
          'Outgoing COM port from Windows Bluetooth settings — e.g. COM5, NOT a MAC address',
        PrinterConnection.usb => 'Not supported — use System driver instead',
      };

  /// Caveats that belong on screen rather than in a README nobody opens.
  ///
  /// USB genuinely cannot print; Bluetooth can, but has never been run against
  /// real hardware. Those are different claims and the UI states them
  /// differently.
  ({String text, bool blocking})? get _connectionCaveat => switch (_connection) {
        PrinterConnection.usb => (
            text: 'USB printing is not implemented — it needs a native driver '
                'this build does not ship. Almost every USB thermal printer '
                'works through System driver instead; select that and enter the '
                'printer name Windows shows.',
            blocking: true,
          ),
        PrinterConnection.bluetooth => (
            text: 'Bluetooth prints through the outgoing COM port Windows '
                'creates when you pair the printer. This path has not been '
                'verified against real hardware — test before a shift, not '
                'during one.',
            blocking: false,
          ),
        _ => null,
      };

  Future<void> _save() async {
    final profile = _profile;
    await ref.read(printerProfileStoreProvider).save(profile);
    // Publish it so the POS prints to the printer just configured, without
    // needing a restart.
    ref.read(printerProfileProvider.notifier).state = profile;
    if (!mounted) return;
    _show('Printer profile saved.');
  }

  /// Renders the self-test and sends it through the real transport.
  ///
  /// The bytes are built by [buildTestReceipt] either way, so a failure here is
  /// unambiguously a transport problem, never a rendering one.
  Future<void> _testPrint() async {
    setState(() => _busy = true);
    final profile = _profile;
    final transport = transportFor(profile.connection);
    try {
      final result =
          await PrintJobRunner(transport).runCopies(profile, buildTestReceipt(profile));
      if (!mounted) return;
      if (result.ok && !result.partial) {
        _show('Sent ${profile.copies} '
            '${profile.copies == 1 ? 'copy' : 'copies'} to ${profile.label}.');
      } else {
        _show(result.message ?? 'Print failed.', isError: !result.ok);
      }
    } on UnimplementedError catch (e) {
      // PrintJobRunner only catches PrintException; an unimplemented transport
      // throws an Error, which must not take the window down.
      if (mounted) _show(e.message ?? 'Transport not implemented.', isError: true);
    } finally {
      await transport.dispose();
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Preview mode: renders through [FakePrinterTransport] so the byte pipeline
  /// can be exercised with no printer attached at all.
  Future<void> _previewBytes() async {
    final profile = _profile;
    final fake = FakePrinterTransport();
    await PrintJobRunner(fake).runCopies(profile, buildTestReceipt(profile));
    if (!mounted) return;
    final builder = EscPosBuilder(profile.paperColumns <= PaperWidth.mm58.columns
        ? PaperWidth.mm58
        : PaperWidth.mm80)
      ..raw(fake.lastJob);
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Preview — ${fake.lastJob.length} bytes'),
        content: SizedBox(
          width: 420,
          child: SingleChildScrollView(
            child: Text(
              builder.plainText,
              style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  void _show(String message, {bool isError = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? context.swad.crimson : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Scaffold(
      appBar: AppBar(title: const Text('Printer config')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: ListView(
            padding: const EdgeInsets.all(SwadSpacing.xl),
            children: [
              Text('Station printer',
                  style: TextStyle(
                      fontSize: 18, fontWeight: FontWeight.bold, color: c.ink)),
              const SizedBox(height: SwadSpacing.xs),
              Text('Backend: $apiBaseUrl',
                  style: TextStyle(fontSize: 12, color: c.inkSoft)),
              const SizedBox(height: SwadSpacing.xl),
              TextField(
                controller: _label,
                decoration: const InputDecoration(labelText: 'Name'),
              ),
              const SizedBox(height: SwadSpacing.lg),
              DropdownButtonFormField<PrinterConnection>(
                initialValue: _connection,
                decoration: const InputDecoration(labelText: 'Connection'),
                items: [
                  for (final v in PrinterConnection.values)
                    DropdownMenuItem(value: v, child: Text(v.label)),
                ],
                onChanged: (v) =>
                    setState(() => _connection = v ?? _connection),
              ),
              if (_connectionCaveat case final caveat?)
                Padding(
                  padding: const EdgeInsets.only(top: SwadSpacing.sm),
                  child: Text(
                    caveat.text,
                    style: TextStyle(
                      fontSize: 12,
                      color: caveat.blocking ? c.crimson : c.turmeric,
                    ),
                  ),
                ),
              const SizedBox(height: SwadSpacing.lg),
              TextField(
                controller: _address,
                decoration: InputDecoration(
                  labelText: 'Address',
                  helperText: _addressHint,
                ),
              ),
              const SizedBox(height: SwadSpacing.lg),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<int>(
                      initialValue: _paperColumns,
                      decoration: const InputDecoration(labelText: 'Paper'),
                      items: [
                        for (final p in PaperWidth.values)
                          DropdownMenuItem(
                            value: p.columns,
                            child: Text('${p.name} (${p.columns} cols)'),
                          ),
                      ],
                      onChanged: (v) =>
                          setState(() => _paperColumns = v ?? _paperColumns),
                    ),
                  ),
                  const SizedBox(width: SwadSpacing.lg),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Copies',
                          style: TextStyle(fontSize: 12, color: c.inkSoft)),
                      const SizedBox(height: SwadSpacing.xs),
                      QtyStepper(
                        quantity: _copies,
                        min: 1,
                        max: 5,
                        onChanged: (v) => setState(() => _copies = v),
                      ),
                    ],
                  ),
                ],
              ),
              SwitchListTile(
                value: _kicksDrawer,
                onChanged: (v) => setState(() => _kicksDrawer = v),
                title: const Text('Cash drawer wired to this printer'),
                contentPadding: EdgeInsets.zero,
              ),
              const SizedBox(height: SwadSpacing.xl),
              FilledButton(
                onPressed: _busy ? null : _save,
                child: const Text('Save profile'),
              ),
              const SizedBox(height: SwadSpacing.md),
              OutlinedButton(
                onPressed: _busy ? null : _testPrint,
                child: Text(_busy ? 'Printing…' : 'Test print'),
              ),
              const SizedBox(height: SwadSpacing.md),
              OutlinedButton(
                onPressed: _busy ? null : _previewBytes,
                child: const Text('Preview (no printer needed)'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
