import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Providers ─────────────────────────────────────────────────────────────────

final _inventoryAdminProvider = FutureProvider.autoDispose<List<InventoryItem>>(
    (ref) => ref.watch(adminServiceProvider).inventory());

final _restockAlertsProvider =
    FutureProvider.autoDispose<List<RestockAlert>>(
        (ref) => ref.watch(adminServiceProvider).restockAlerts());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminInventoryPage extends ConsumerStatefulWidget {
  const AdminInventoryPage({super.key});

  @override
  ConsumerState<AdminInventoryPage> createState() =>
      _AdminInventoryPageState();
}

class _AdminInventoryPageState extends ConsumerState<AdminInventoryPage> {
  String _search = '';

  @override
  Widget build(BuildContext context) {
    final inventory = ref.watch(_inventoryAdminProvider);
    final alerts = ref.watch(_restockAlertsProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Inventory',
      subtitle: 'Track stock levels and restock alerts',
      onRefresh: () async {
        ref.invalidate(_inventoryAdminProvider);
        ref.invalidate(_restockAlertsProvider);
      },
      actions: [
        FilledButton.icon(
          icon: const Icon(Icons.add, size: 16),
          label: const Text('Add Item'),
          onPressed: () => _showDialog(context, ref),
        ),
      ],
      child: Column(
        children: [
          // Restock alerts
          alerts.when(
            data: (list) {
              if (list.isEmpty) return const SizedBox.shrink();
              return Column(children: [
                AdminSection(
                  title: '⚠ Restock Alerts',
                  subtitle:
                      '${list.length} item${list.length == 1 ? '' : 's'} need attention',
                  child: Column(
                    children: list
                        .map((a) => _AlertRow(alert: a))
                        .toList(),
                  ),
                ),
                const SizedBox(height: SwadSpacing.xl),
              ]);
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),

          // Search
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search inventory…',
              prefixIcon: Icon(Icons.search, size: 18),
              isDense: true,
            ),
            onChanged: (v) => setState(() => _search = v),
          ),
          const SizedBox(height: SwadSpacing.lg),

          // Inventory list
          AdminSection(
            title: 'All Items',
            trailing: inventory.when(
              data: (list) => Text('${list.length} items',
                  style: TextStyle(fontSize: 12, color: c.inkSoft)),
              loading: () => const SizedBox.shrink(),
              error: (_, __) => const SizedBox.shrink(),
            ),
            padding: EdgeInsets.zero,
            child: AdminAsync<List<InventoryItem>>(
              value: inventory,
              onRetry: () => ref.invalidate(_inventoryAdminProvider),
              emptyTitle: 'No inventory items',
              emptyHint: 'Add ingredients and supplies to track stock.',
              data: (list) {
                final filtered = list
                    .where((item) => _search.isEmpty ||
                        item.name
                            .toLowerCase()
                            .contains(_search.toLowerCase()))
                    .toList();

                if (filtered.isEmpty) {
                  return Padding(
                    padding: const EdgeInsets.all(SwadSpacing.xl),
                    child: Center(
                        child: Text('No items match your search.',
                            style: TextStyle(color: c.inkSoft))),
                  );
                }

                return Column(
                  children: filtered.asMap().entries.map((e) {
                    final item = e.value;
                    final isLast = e.key == filtered.length - 1;
                    return _InventoryRow(
                      item: item,
                      isLast: isLast,
                      onEdit: () => _showDialog(context, ref, item: item),
                      onAdjust: () =>
                          _showStockAdjustDialog(context, ref, item),
                    );
                  }).toList(),
                );
              },
            ),
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }

  Future<void> _showDialog(BuildContext context, WidgetRef ref,
      {InventoryItem? item}) async {
    await showDialog(
      context: context,
      builder: (ctx) => _InventoryDialog(item: item, ref: ref),
    );
    ref.invalidate(_inventoryAdminProvider);
  }

  Future<void> _showStockAdjustDialog(
      BuildContext context, WidgetRef ref, InventoryItem item) async {
    await showDialog(
      context: context,
      builder: (ctx) => _StockAdjustDialog(item: item, ref: ref),
    );
    ref.invalidate(_inventoryAdminProvider);
  }
}

// ── Alert Row ─────────────────────────────────────────────────────────────────

class _AlertRow extends StatelessWidget {
  const _AlertRow({required this.alert});
  final RestockAlert alert;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final isCritical = alert.severity == 'critical';
    return Container(
      margin: const EdgeInsets.only(bottom: SwadSpacing.sm),
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        color: isCritical ? c.crimsonLight : c.turmericLight,
        borderRadius: BorderRadius.circular(SwadRadius.md),
      ),
      child: Row(children: [
        Icon(
          isCritical ? Icons.error_outline : Icons.warning_outlined,
          color: isCritical ? c.crimson : c.turmeric,
          size: 18,
        ),
        const SizedBox(width: SwadSpacing.sm),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(alert.name,
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
            Text(
              '${alert.currentStock} ${alert.unit} remaining '
              '(min: ${alert.minThreshold} ${alert.unit}) · ${alert.suggestedAction}',
              style: TextStyle(fontSize: 11, color: c.inkSoft),
            ),
          ]),
        ),
        StatusPill(
          label: isCritical ? 'CRITICAL' : 'LOW',
          tone: isCritical ? StatusTone.danger : StatusTone.warning,
        ),
      ]),
    );
  }
}

// ── Inventory Row ─────────────────────────────────────────────────────────────

class _InventoryRow extends StatelessWidget {
  const _InventoryRow({
    required this.item,
    required this.isLast,
    required this.onEdit,
    required this.onAdjust,
  });

  final InventoryItem item;
  final bool isLast;
  final VoidCallback onEdit;
  final VoidCallback onAdjust;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final pct = item.minThreshold > Decimal.zero
        ? (item.currentStock / item.minThreshold).toDouble().clamp(0.0, 2.0)
        : 1.0;
    final isLow = item.isLow;

    return Container(
      decoration: isLast
          ? null
          : BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.lg, vertical: SwadSpacing.md),
      child: Row(children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: isLow ? c.crimsonLight : c.forestLight,
            borderRadius: BorderRadius.circular(SwadRadius.md),
          ),
          child: Icon(
            isLow ? Icons.warning_outlined : Icons.inventory_2_outlined,
            color: isLow ? c.crimson : c.forest,
            size: 18,
          ),
        ),
        const SizedBox(width: SwadSpacing.md),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(item.name,
                style: const TextStyle(
                    fontWeight: FontWeight.bold, fontSize: 13)),
            const SizedBox(height: 4),
            Row(children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(SwadRadius.pill),
                  child: LinearProgressIndicator(
                    value: pct / 2,
                    backgroundColor: c.border,
                    color: isLow ? c.crimson : c.forest,
                    minHeight: 4,
                  ),
                ),
              ),
              const SizedBox(width: SwadSpacing.sm),
              Text(
                '${item.currentStock} / ${item.minThreshold} ${item.unit}',
                style: TextStyle(
                    fontSize: 11,
                    color: isLow ? c.crimson : c.inkSoft),
              ),
            ]),
          ]),
        ),
        const SizedBox(width: SwadSpacing.md),
        Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text(fmtMoney(item.costPerUnit) + '/${item.unit}',
              style: const TextStyle(
                  fontWeight: FontWeight.bold, fontSize: 13)),
          if (isLow)
            StatusPill(label: 'LOW STOCK', tone: StatusTone.danger),
        ]),
        const SizedBox(width: SwadSpacing.md),
        IconButton(
          icon: const Icon(Icons.tune, size: 18),
          onPressed: onAdjust,
          tooltip: 'Adjust Stock',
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

// ── Inventory Dialog ──────────────────────────────────────────────────────────

class _InventoryDialog extends StatefulWidget {
  const _InventoryDialog({this.item, required this.ref});
  final InventoryItem? item;
  final WidgetRef ref;

  @override
  State<_InventoryDialog> createState() => _InventoryDialogState();
}

class _InventoryDialogState extends State<_InventoryDialog> {
  late final _name = TextEditingController(text: widget.item?.name ?? '');
  late final _unit = TextEditingController(text: widget.item?.unit ?? '');
  late final _stock = TextEditingController(
      text: widget.item != null ? widget.item!.currentStock.toString() : '');
  late final _minThreshold = TextEditingController(
      text: widget.item != null ? widget.item!.minThreshold.toString() : '');
  late final _costPerUnit = TextEditingController(
      text: widget.item != null ? widget.item!.costPerUnit.toString() : '');
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _unit.dispose();
    _stock.dispose();
    _minThreshold.dispose();
    _costPerUnit.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.item != null;
    return AlertDialog(
      title: Text(isEdit ? 'Edit Inventory Item' : 'Add Inventory Item'),
      content: SizedBox(
        width: 480,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_error != null) ...[
            AdminFormError(_error!),
            const SizedBox(height: SwadSpacing.md),
          ],
          Row(children: [
            Expanded(child: AdminInput(controller: _name, label: 'Item Name')),
            const SizedBox(width: SwadSpacing.md),
            Expanded(
                child: AdminInput(
                    controller: _unit, label: 'Unit (kg, L, pcs…)')),
          ]),
          const SizedBox(height: SwadSpacing.md),
          Row(children: [
            Expanded(
                child: AdminInput(
                    controller: _stock,
                    label: 'Current Stock',
                    keyboardType: const TextInputType.numberWithOptions(
                        decimal: true))),
            const SizedBox(width: SwadSpacing.md),
            Expanded(
                child: AdminInput(
                    controller: _minThreshold,
                    label: 'Min Threshold',
                    keyboardType: const TextInputType.numberWithOptions(
                        decimal: true))),
            const SizedBox(width: SwadSpacing.md),
            Expanded(
                child: AdminInput(
                    controller: _costPerUnit,
                    label: 'Cost / Unit (Rs)',
                    keyboardType: const TextInputType.numberWithOptions(
                        decimal: true))),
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
    if (_name.text.trim().isEmpty || _unit.text.trim().isEmpty) {
      setState(() => _error = 'Name and unit are required.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final payload = {
        'name': _name.text.trim(),
        'unit': _unit.text.trim(),
        'current_stock': double.tryParse(_stock.text) ?? 0,
        'min_threshold': double.tryParse(_minThreshold.text) ?? 0,
        'cost_per_unit': double.tryParse(_costPerUnit.text) ?? 0,
      };
      if (widget.item != null) {
        await widget.ref
            .read(adminServiceProvider)
            .updateInventory(widget.item!.id, payload);
      } else {
        await widget.ref
            .read(adminServiceProvider)
            .createInventory(payload);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}

// ── Stock Adjust Dialog ────────────────────────────────────────────────────────

class _StockAdjustDialog extends StatefulWidget {
  const _StockAdjustDialog({required this.item, required this.ref});
  final InventoryItem item;
  final WidgetRef ref;

  @override
  State<_StockAdjustDialog> createState() => _StockAdjustDialogState();
}

class _StockAdjustDialogState extends State<_StockAdjustDialog> {
  late final _stock = TextEditingController(
      text: widget.item.currentStock.toString());
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _stock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text('Adjust Stock — ${widget.item.name}'),
      content: SizedBox(
        width: 340,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_error != null) ...[
            AdminFormError(_error!),
            const SizedBox(height: SwadSpacing.md),
          ],
          AdminInput(
            controller: _stock,
            label: 'New Stock (${widget.item.unit})',
            keyboardType:
                const TextInputType.numberWithOptions(decimal: true),
          ),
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
              : const Text('Update Stock'),
        ),
      ],
    );
  }

  Future<void> _save() async {
    final newStock =
        Decimal.tryParse(_stock.text.replaceAll(',', ''));
    if (newStock == null) {
      setState(() => _error = 'Enter a valid stock amount.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.ref
          .read(adminServiceProvider)
          .setInventoryStock(widget.item.id, newStock);
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}
