import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Providers ─────────────────────────────────────────────────────────────────

final _tablesAdminProvider = FutureProvider.autoDispose<List<CafeTable>>(
    (ref) => ref.watch(tableServiceProvider).list());

final _staffForAssignProvider = FutureProvider.autoDispose<List<StaffMember>>(
    (ref) => ref.watch(adminServiceProvider).staff());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminTablesPage extends ConsumerWidget {
  const AdminTablesPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tables = ref.watch(_tablesAdminProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Tables & QR',
      subtitle: 'Manage dining tables, assign staff and view QR codes',
      onRefresh: () async => ref.invalidate(_tablesAdminProvider),
      actions: [
        FilledButton.icon(
          icon: const Icon(Icons.add, size: 16),
          label: const Text('Add Table'),
          onPressed: () => _showTableDialog(context, ref),
        ),
      ],
      child: Column(
        children: [
          // Status summary
          tables.when(
            data: (list) => _StatusSummary(tables: list),
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
          const SizedBox(height: SwadSpacing.xl),

          AdminSection(
            title: 'All Tables',
            trailing: tables.when(
              data: (list) => Text('${list.length} tables',
                  style: TextStyle(fontSize: 12, color: c.inkSoft)),
              loading: () => const SizedBox.shrink(),
              error: (_, __) => const SizedBox.shrink(),
            ),
            padding: EdgeInsets.zero,
            child: AdminAsync<List<CafeTable>>(
              value: tables,
              onRetry: () => ref.invalidate(_tablesAdminProvider),
              emptyTitle: 'No tables yet',
              emptyHint: 'Add a table to start assigning QR codes.',
              data: (list) => Column(
                children: list.asMap().entries.map((e) {
                  final t = e.value;
                  final isLast = e.key == list.length - 1;
                  return _TableRow(
                    table: t,
                    isLast: isLast,
                    onEdit: () => _showTableDialog(context, ref, table: t),
                    onViewQr: () => _showQrDialog(context, ref, t),
                    onRegenQr: () => _regenQr(context, ref, t),
                    onAssignStaff: () => _showAssignDialog(context, ref, t),
                  );
                }).toList(),
              ),
            ),
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }

  Future<void> _showTableDialog(BuildContext context, WidgetRef ref,
      {CafeTable? table}) async {
    await showDialog(
      context: context,
      builder: (ctx) => _TableDialog(table: table, ref: ref),
    );
    ref.invalidate(_tablesAdminProvider);
  }

  Future<void> _showQrDialog(
      BuildContext context, WidgetRef ref, CafeTable table) async {
    await showDialog(
      context: context,
      builder: (ctx) => _QrDialog(table: table),
    );
  }

  Future<void> _regenQr(
      BuildContext context, WidgetRef ref, CafeTable table) async {
    try {
      final token =
          await ref.read(tableServiceProvider).regenerateQr(table.id);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text('QR regenerated. New token: $token')));
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Failed to regenerate QR: $e')));
      }
    }
    ref.invalidate(_tablesAdminProvider);
  }

  Future<void> _showAssignDialog(
      BuildContext context, WidgetRef ref, CafeTable table) async {
    await showDialog(
      context: context,
      builder: (ctx) => _AssignStaffDialog(table: table, ref: ref),
    );
    ref.invalidate(_tablesAdminProvider);
  }
}

// ── Status Summary ─────────────────────────────────────────────────────────────

class _StatusSummary extends StatelessWidget {
  const _StatusSummary({required this.tables});
  final List<CafeTable> tables;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final available = tables.where((t) => t.status == TableStatus.available).length;
    final occupied = tables.where((t) => t.status == TableStatus.occupied).length;
    final reserved = tables.where((t) => t.status == TableStatus.reserved).length;
    final cleaning = tables.where((t) => t.status == TableStatus.cleaning).length;

    return Row(children: [
      Expanded(
          child: StatCard(
              label: 'Total', value: '${tables.length}',
              icon: Icons.table_bar_outlined)),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
              label: 'Available',
              value: '$available',
              icon: Icons.check_circle_outline,
              accent: c.forest)),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
              label: 'Occupied',
              value: '$occupied',
              icon: Icons.people_outlined,
              accent: c.turmeric)),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
              label: 'Reserved',
              value: '$reserved',
              icon: Icons.event_seat_outlined,
              accent: c.saffron)),
      const SizedBox(width: SwadSpacing.md),
      Expanded(
          child: StatCard(
              label: 'Cleaning',
              value: '$cleaning',
              icon: Icons.cleaning_services_outlined,
              accent: c.inkSoft)),
    ]);
  }
}

// ── Table Row ─────────────────────────────────────────────────────────────────

class _TableRow extends StatelessWidget {
  const _TableRow({
    required this.table,
    required this.isLast,
    required this.onEdit,
    required this.onViewQr,
    required this.onRegenQr,
    required this.onAssignStaff,
  });

  final CafeTable table;
  final bool isLast;
  final VoidCallback onEdit;
  final VoidCallback onViewQr;
  final VoidCallback onRegenQr;
  final VoidCallback onAssignStaff;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Container(
      decoration: isLast
          ? null
          : BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.lg, vertical: SwadSpacing.md),
      child: Row(children: [
        // QR icon placeholder
        Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            color: c.paperDark,
            borderRadius: BorderRadius.circular(SwadRadius.md),
            border: Border.all(color: c.border),
          ),
          child: Icon(Icons.qr_code_2, color: c.saffron),
        ),
        const SizedBox(width: SwadSpacing.md),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text(table.name,
                  style: const TextStyle(
                      fontWeight: FontWeight.bold, fontSize: 14)),
              const SizedBox(width: SwadSpacing.sm),
              StatusPill.tableStatus(table.status),
            ]),
            const SizedBox(height: 2),
            Text(
              [
                'Capacity: ${table.capacity}',
                if (table.floor != null && table.floor!.isNotEmpty)
                  'Floor: ${table.floor}',
              ].join(' · '),
              style: TextStyle(fontSize: 11, color: c.inkSoft),
            ),
          ]),
        ),
        // Actions
        TextButton.icon(
          icon: const Icon(Icons.qr_code, size: 14),
          label: const Text('QR'),
          onPressed: onViewQr,
        ),
        IconButton(
          icon: const Icon(Icons.refresh, size: 18),
          onPressed: onRegenQr,
          tooltip: 'Regenerate QR',
        ),
        IconButton(
          icon: const Icon(Icons.person_add_outlined, size: 18),
          onPressed: onAssignStaff,
          tooltip: 'Assign Staff',
        ),
        IconButton(
          icon: const Icon(Icons.edit_outlined, size: 18),
          onPressed: onEdit,
          tooltip: 'Edit',
        ),
      ]),
    );
  }
}

// ── QR Dialog ─────────────────────────────────────────────────────────────────

class _QrDialog extends StatelessWidget {
  const _QrDialog({required this.table});
  final CafeTable table;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final qrUrl = table.qrToken.isNotEmpty ? table.qrToken : 'No QR token available';
    return AlertDialog(
      title: Text('QR Code — ${table.name}'),
      content: SizedBox(
        width: 320,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          // QR placeholder (would be replaced with real QR widget)
          Container(
            width: 200,
            height: 200,
            decoration: BoxDecoration(
              color: c.paperDark,
              border: Border.all(color: c.border),
              borderRadius: BorderRadius.circular(SwadRadius.md),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.qr_code_2, size: 100, color: c.ink),
                const SizedBox(height: SwadSpacing.xs),
                Text(table.name,
                    style: TextStyle(
                        fontWeight: FontWeight.bold, color: c.inkSoft)),
              ],
            ),
          ),
          const SizedBox(height: SwadSpacing.lg),
          Container(
            padding: const EdgeInsets.all(SwadSpacing.md),
            decoration: BoxDecoration(
              color: c.paperDark,
              borderRadius: BorderRadius.circular(SwadRadius.md),
            ),
            child: Row(children: [
              Expanded(
                  child: Text(qrUrl,
                      style: TextStyle(fontSize: 11, color: c.inkSoft),
                      overflow: TextOverflow.ellipsis)),
              IconButton(
                icon: const Icon(Icons.copy, size: 16),
                onPressed: () =>
                    Clipboard.setData(ClipboardData(text: qrUrl)),
                tooltip: 'Copy URL',
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
              ),
            ]),
          ),
        ]),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Close')),
      ],
    );
  }
}

// ── Table Dialog ──────────────────────────────────────────────────────────────

class _TableDialog extends StatefulWidget {
  const _TableDialog({this.table, required this.ref});
  final CafeTable? table;
  final WidgetRef ref;

  @override
  State<_TableDialog> createState() => _TableDialogState();
}

class _TableDialogState extends State<_TableDialog> {
  late final _name =
      TextEditingController(text: widget.table?.name ?? '');
  late final _capacity = TextEditingController(
      text: widget.table?.capacity.toString() ?? '');
  late final _floor =
      TextEditingController(text: widget.table?.floor ?? '');
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _capacity.dispose();
    _floor.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.table != null;
    return AlertDialog(
      title: Text(isEdit ? 'Edit Table' : 'Add Table'),
      content: SizedBox(
        width: 420,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_error != null) ...[
            AdminFormError(_error!),
            const SizedBox(height: SwadSpacing.md),
          ],
          AdminInput(controller: _name, label: 'Table Name'),
          const SizedBox(height: SwadSpacing.md),
          Row(children: [
            Expanded(
                child: AdminInput(
                    controller: _capacity,
                    label: 'Capacity',
                    keyboardType: TextInputType.number)),
            const SizedBox(width: SwadSpacing.md),
            Expanded(
                child: AdminInput(
                    controller: _floor,
                    label: 'Floor / Section (optional)')),
          ]),
        ]),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel')),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: _saving
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : Text(isEdit ? 'Save' : 'Add'),
        ),
      ],
    );
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'Table name is required.');
      return;
    }
    final cap = int.tryParse(_capacity.text.trim()) ?? 0;
    if (cap <= 0) {
      setState(() => _error = 'Enter a valid capacity.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      if (widget.table != null) {
        await widget.ref.read(tableServiceProvider).update(
              widget.table!.id,
              name: _name.text.trim(),
              capacity: cap,
              floor: _floor.text.trim().isEmpty ? null : _floor.text.trim(),
            );
      } else {
        await widget.ref.read(tableServiceProvider).create(
              name: _name.text.trim(),
              capacity: cap,
              floor: _floor.text.trim().isEmpty ? null : _floor.text.trim(),
            );
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}

// ── Assign Staff Dialog ────────────────────────────────────────────────────────

class _AssignStaffDialog extends StatefulWidget {
  const _AssignStaffDialog({required this.table, required this.ref});
  final CafeTable table;
  final WidgetRef ref;

  @override
  State<_AssignStaffDialog> createState() => _AssignStaffDialogState();
}

class _AssignStaffDialogState extends State<_AssignStaffDialog> {
  String? _selectedStaffId;
  bool _saving = false;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final staffAsync = widget.ref.watch(_staffForAssignProvider);
    return AlertDialog(
      title: Text('Assign Staff — ${widget.table.name}'),
      content: SizedBox(
        width: 360,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_error != null) ...[
            AdminFormError(_error!),
            const SizedBox(height: SwadSpacing.md),
          ],
          staffAsync.when(
            data: (list) => DropdownButtonFormField<String?>(
              value: _selectedStaffId,
              hint: const Text('Unassign / No staff'),
              decoration: const InputDecoration(isDense: true),
              items: [
                const DropdownMenuItem<String?>(
                    value: null, child: Text('Unassign')),
                ...list
                    .where((s) => s.isActive)
                    .map((s) => DropdownMenuItem(
                          value: s.id,
                          child: Text('${s.name} (${s.role.wire})'),
                        )),
              ],
              onChanged: (v) => setState(() => _selectedStaffId = v),
            ),
            loading: () => const CircularProgressIndicator(),
            error: (e, _) => AdminFormError(e.toString()),
          ),
        ]),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel')),
        FilledButton(
          onPressed: _saving ? null : _assign,
          child: _saving
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('Assign'),
        ),
      ],
    );
  }

  Future<void> _assign() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.ref
          .read(tableServiceProvider)
          .assignStaff(widget.table.id, _selectedStaffId);
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}
