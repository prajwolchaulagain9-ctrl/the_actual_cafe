import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../printing.dart';
import '../providers.dart';

/// Configures this station's printer and proves the print pipeline end to end.
///
/// Two columns on a till: the form on the left, a live receipt preview on the
/// right. The preview is the point — it renders through the same
/// [EscPosBuilder] the real job uses, so paper width and column count can be
/// checked before anyone walks to the printer, and a station with no printer
/// attached at all can still verify its configuration.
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

  /// Set once a profile has been saved in this session, so the screen can say
  /// so rather than leaving the cashier guessing whether it took.
  var _saved = false;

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
      _saved = true;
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
    setState(() => _saved = true);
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
      final result = await PrintJobRunner(transport)
          .runCopies(profile, buildTestReceipt(profile));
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
      if (mounted) {
        _show(e.message ?? 'Transport not implemented.', isError: true);
      }
    } finally {
      await transport.dispose();
      if (mounted) setState(() => _busy = false);
    }
  }

  /// The receipt as text, rendered through the real byte pipeline.
  ///
  /// [FakePrinterTransport] stands in for hardware, so this exercises
  /// [EscPosBuilder] exactly as a live print would — the preview cannot drift
  /// from what the paper says.
  String get _previewText {
    final profile = _profile;
    final fake = FakePrinterTransport();
    PrintJobRunner(fake).runCopies(profile, buildTestReceipt(profile));
    final builder = EscPosBuilder(
      profile.paperColumns <= PaperWidth.mm58.columns
          ? PaperWidth.mm58
          : PaperWidth.mm80,
    )..raw(fake.lastJob);
    return builder.plainText;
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
    // The preview folds away on a narrow window; the form is the part that has
    // to work.
    final showPreview = MediaQuery.sizeOf(context).width >= 1080;

    return Material(
      // Material rather than Scaffold: the shell already provides one, and
      // nesting Scaffolds double-draws the background. But a Material ancestor
      // is required by TextField, and this screen must stand alone in a test.
      color: c.paperDark,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            flex: 3,
            child: Container(
              color: c.paper,
              child: Column(
                children: [
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.all(SwadSpacing.xl),
                      children: [
                        _heading(context),
                        const SizedBox(height: SwadSpacing.xl),
                        const SwadSectionHeader(label: 'This station'),
                        const SizedBox(height: SwadSpacing.md),
                        _stationCard(context),
                        const SizedBox(height: SwadSpacing.xl),
                        const SwadSectionHeader(label: 'Paper and copies'),
                        const SizedBox(height: SwadSpacing.md),
                        _paperCard(context),
                      ],
                    ),
                  ),
                  // Pinned rather than scrolled with the form: Save and Test
                  // print are why the cashier opened this screen, and they must
                  // not require finding the bottom of a long form first.
                  Container(
                    padding: const EdgeInsets.all(SwadSpacing.lg),
                    decoration: BoxDecoration(
                      color: c.paper,
                      border: Border(top: BorderSide(color: c.border)),
                      boxShadow: SwadShadow.bottomBar,
                    ),
                    child: _actions(context, showPreview: showPreview),
                  ),
                ],
              ),
            ),
          ),
          if (showPreview)
            Expanded(
              flex: 2,
              child: _preview(context),
            ),
        ],
      ),
    );
  }

  Widget _heading(BuildContext context) {
    final c = context.swad;
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                // Asserted by desktop_test.dart — and it is also the right
                // title, so it stays.
                'Printer config',
                style: TextStyle(
                  fontFamily: SwadType.display,
                  package: SwadType.package,
                  fontFamilyFallback: SwadType.fallback,
                  fontSize: 24,
                  fontWeight: FontWeight.w700,
                  fontVariations: const [FontVariation('wght', 700)],
                  color: c.ink,
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                'Where this till sends receipts. Applies to this machine only.',
                style: TextStyle(
                    fontSize: SwadType.bodySmall, color: c.inkSoft),
              ),
            ],
          ),
        ),
        if (_saved)
          const StatusPill(label: 'CONFIGURED', tone: StatusTone.success)
        else
          const StatusPill(label: 'NOT SAVED', tone: StatusTone.warning),
      ],
    );
  }

  Widget _stationCard(BuildContext context) {
    final c = context.swad;
    final caveat = _connectionCaveat;

    return SwadCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _label,
            decoration: const InputDecoration(
              labelText: 'Name',
              helperText: 'Shown on the test print and in error messages.',
            ),
          ),
          const SizedBox(height: SwadSpacing.lg),
          DropdownButtonFormField<PrinterConnection>(
            initialValue: _connection,
            decoration: const InputDecoration(labelText: 'Connection'),
            items: [
              for (final v in PrinterConnection.values)
                DropdownMenuItem(value: v, child: Text(v.label)),
            ],
            onChanged: (v) => setState(() => _connection = v ?? _connection),
          ),
          if (caveat != null)
            Padding(
              padding: const EdgeInsets.only(top: SwadSpacing.md),
              child: SwadNotice(
                message: caveat.text,
                // A blocking caveat means this transport cannot print at all;
                // an unverified one means it should but has never been proven.
                tone: caveat.blocking ? StatusTone.danger : StatusTone.warning,
                title: caveat.blocking
                    ? 'This will not print'
                    : 'Untested against real hardware',
              ),
            ),
          const SizedBox(height: SwadSpacing.lg),
          TextField(
            controller: _address,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              labelText: 'Address',
              helperText: _addressHint,
              helperMaxLines: 2,
              prefixIcon: Icon(
                switch (_connection) {
                  PrinterConnection.network => Icons.lan_outlined,
                  PrinterConnection.systemDriver => Icons.print_outlined,
                  PrinterConnection.bluetooth => Icons.bluetooth_rounded,
                  PrinterConnection.usb => Icons.usb_rounded,
                },
                size: 18,
                color: c.inkSoft,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _paperCard(BuildContext context) {
    final c = context.swad;

    return SwadCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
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
                      style: TextStyle(
                        fontSize: SwadType.caption,
                        color: c.inkSoft,
                        fontWeight: FontWeight.w500,
                      )),
                  const SizedBox(height: SwadSpacing.xs + 2),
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
          const SizedBox(height: SwadSpacing.md),
          const Divider(height: 1),
          const SizedBox(height: SwadSpacing.md),
          // A plain Row rather than SwitchListTile: a ListTile inside a card's
          // decorated box cannot paint its own background or ink, and Flutter
          // asserts about it.
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Cash drawer wired to this printer',
                      style: TextStyle(
                        fontSize: SwadType.bodySmall,
                        fontWeight: FontWeight.w600,
                        color: c.ink,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      'Pulses the drawer on cash sales only.',
                      style: TextStyle(
                          fontSize: SwadType.caption, color: c.inkSoft),
                    ),
                  ],
                ),
              ),
              Switch(
                value: _kicksDrawer,
                onChanged: (v) => setState(() => _kicksDrawer = v),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _actions(BuildContext context, {required bool showPreview}) => Row(
        children: [
          // Preview first in the row but secondary in weight: on a narrow window
          // the live preview pane is gone, so this is the only way to check the
          // column fit without walking to the printer.
          if (!showPreview) ...[
            Expanded(
              child: SizedBox(
                height: SwadSizing.minTouchTarget,
                child: OutlinedButton.icon(
                  onPressed: _busy ? null : _showPreviewDialog,
                  icon: const Icon(Icons.receipt_long_rounded, size: 16),
                  label: const Text('Preview'),
                ),
              ),
            ),
            const SizedBox(width: SwadSpacing.sm),
          ],
          Expanded(
            child: SizedBox(
              height: SwadSizing.minTouchTarget,
              child: OutlinedButton.icon(
                onPressed: _busy ? null : _testPrint,
                icon: _busy
                    ? const SizedBox(
                        width: 15,
                        height: 15,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.print_rounded, size: 16),
                // 'Test print' is asserted by desktop_test.dart.
                label: Text(_busy ? 'Printing…' : 'Test print'),
              ),
            ),
          ),
          const SizedBox(width: SwadSpacing.sm),
          Expanded(
            flex: 2,
            child: SizedBox(
              height: SwadSizing.minTouchTarget,
              child: FilledButton.icon(
                onPressed: _busy ? null : _save,
                icon: const Icon(Icons.save_rounded, size: 16),
                label: const Text('Save profile'),
              ),
            ),
          ),
        ],
      );

  Future<void> _showPreviewDialog() async {
    final text = _previewText;
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Receipt preview'),
        content: SizedBox(
          width: 420,
          child: SingleChildScrollView(
            child: _paperSlip(dialogContext, text),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  Widget _preview(BuildContext context) {
    final c = context.swad;
    final profile = _profile;

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.xl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SwadSectionHeader(
            label: 'Live preview · ${profile.paperColumns} columns',
            icon: Icons.receipt_long_rounded,
          ),
          const SizedBox(height: SwadSpacing.sm),
          Text(
            'Rendered through the same byte pipeline as a real print, so the '
            'column fit here is the column fit on paper.',
            style: TextStyle(fontSize: SwadType.caption, color: c.inkSoft),
          ),
          const SizedBox(height: SwadSpacing.md),
          Expanded(
            child: SingleChildScrollView(
              child: _paperSlip(context, _previewText),
            ),
          ),
        ],
      ),
    );
  }

  /// The preview text on something that looks like a paper slip.
  Widget _paperSlip(BuildContext context, String text) {
    final c = context.swad;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        // Always white with a real shadow: this is standing in for paper, and
        // it should read as paper rather than as another panel.
        color: Colors.white,
        borderRadius: BorderRadius.circular(SwadRadius.sm),
        border: Border.all(color: c.border),
        boxShadow: SwadShadow.card,
      ),
      child: Text(
        text,
        style: const TextStyle(
          // Monospace, because the whole question a preview answers is whether
          // the columns line up.
          fontFamily: 'monospace',
          fontSize: 11,
          height: 1.45,
          color: Color(0xFF1A1A1A),
        ),
      ),
    );
  }
}
