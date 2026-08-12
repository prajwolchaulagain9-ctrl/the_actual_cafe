import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Provider ──────────────────────────────────────────────────────────────────

final _couponsProvider = FutureProvider.autoDispose<List<Coupon>>(
    (ref) => ref.watch(adminServiceProvider).coupons());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminCouponsPage extends ConsumerWidget {
  const AdminCouponsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final coupons = ref.watch(_couponsProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Coupons',
      subtitle: 'Create and manage discount codes',
      onRefresh: () async => ref.invalidate(_couponsProvider),
      actions: [
        FilledButton.icon(
          icon: const Icon(Icons.add, size: 16),
          label: const Text('Add Coupon'),
          onPressed: () => _showDialog(context, ref),
        ),
      ],
      child: Column(
        children: [
          // KPI strip
          coupons.when(
            data: (list) {
              final active = list.where((c) => c.isActive).length;
              final totalUses = list.fold(0, (s, c) => s + c.usesCount);
              return Row(children: [
                Expanded(
                    child: StatCard(
                        label: 'Total Coupons',
                        value: '${list.length}',
                        icon: Icons.confirmation_number_outlined)),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                    child: StatCard(
                        label: 'Active',
                        value: '$active',
                        icon: Icons.check_circle_outline,
                        accent: c.forest)),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                    child: StatCard(
                        label: 'Total Uses',
                        value: '$totalUses',
                        icon: Icons.people_outlined,
                        accent: c.saffron)),
              ]);
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
          const SizedBox(height: SwadSpacing.xl),

          // List
          AdminSection(
            title: 'All Coupons',
            padding: EdgeInsets.zero,
            child: AdminAsync<List<Coupon>>(
              value: coupons,
              onRetry: () => ref.invalidate(_couponsProvider),
              emptyTitle: 'No coupons yet',
              emptyHint:
                  'Create a discount coupon to reward customers.',
              data: (list) => Column(
                children: list.asMap().entries.map((e) {
                  final coupon = e.value;
                  final isLast = e.key == list.length - 1;
                  return _CouponRow(
                    coupon: coupon,
                    isLast: isLast,
                    onToggle: () => _toggleCoupon(ref, coupon),
                    onEdit: () => _showDialog(context, ref, coupon: coupon),
                    onDelete: () =>
                        _deleteCoupon(context, ref, coupon),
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

  Future<void> _toggleCoupon(WidgetRef ref, Coupon coupon) async {
    try {
      await ref
          .read(adminServiceProvider)
          .updateCoupon(coupon.id, {'is_active': !coupon.isActive});
      ref.invalidate(_couponsProvider);
    } catch (_) {}
  }

  Future<void> _deleteCoupon(
      BuildContext context, WidgetRef ref, Coupon coupon) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Delete "${coupon.code}"?'),
        content: const Text('This cannot be undone.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: context.swad.crimson),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (ok == true) {
      try {
        await ref.read(adminServiceProvider).deleteCoupon(coupon.id);
        ref.invalidate(_couponsProvider);
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Failed: $e')));
        }
      }
    }
  }

  Future<void> _showDialog(BuildContext context, WidgetRef ref,
      {Coupon? coupon}) async {
    await showDialog(
      context: context,
      builder: (ctx) => _CouponDialog(coupon: coupon, ref: ref),
    );
    ref.invalidate(_couponsProvider);
  }
}

// ── Coupon Row ────────────────────────────────────────────────────────────────

class _CouponRow extends StatelessWidget {
  const _CouponRow({
    required this.coupon,
    required this.isLast,
    required this.onToggle,
    required this.onEdit,
    required this.onDelete,
  });

  final Coupon coupon;
  final bool isLast;
  final VoidCallback onToggle;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final now = DateTime.now();
    final isExpired = now.isAfter(coupon.validTo);
    final valueStr = coupon.type == DiscountType.percentage
        ? '${coupon.value}% off'
        : fmtMoney(coupon.value) + ' off';

    return Container(
      decoration: isLast
          ? null
          : BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.lg, vertical: SwadSpacing.md),
      child: Row(children: [
        // Code badge
        Container(
          padding: const EdgeInsets.symmetric(
              horizontal: SwadSpacing.md, vertical: SwadSpacing.xs),
          decoration: BoxDecoration(
            color: coupon.isActive && !isExpired
                ? c.saffronLight
                : c.paperDark,
            border: Border.all(
              color: coupon.isActive && !isExpired ? c.saffron : c.border,
            ),
            borderRadius: BorderRadius.circular(SwadRadius.md),
          ),
          child: Text(
            coupon.code,
            style: TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 13,
              fontFamily: 'monospace',
              color: coupon.isActive && !isExpired
                  ? c.saffronDark
                  : c.inkSoft,
            ),
          ),
        ),
        const SizedBox(width: SwadSpacing.md),
        // Details
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(valueStr,
                style: const TextStyle(
                    fontWeight: FontWeight.bold, fontSize: 13)),
            Text(
              'Min order: ${fmtMoney(coupon.minOrder)} · '
              'Valid: ${_fmt(coupon.validFrom)}–${_fmt(coupon.validTo)} · '
              '${coupon.usesCount}${coupon.maxUses != null ? '/${coupon.maxUses}' : ''} uses',
              style: TextStyle(fontSize: 11, color: c.inkSoft),
            ),
          ]),
        ),
        if (isExpired)
          StatusPill(label: 'EXPIRED', tone: StatusTone.danger)
        else
          StatusPill(
            label: coupon.isActive ? 'ACTIVE' : 'INACTIVE',
            tone: coupon.isActive ? StatusTone.success : StatusTone.neutral,
          ),
        const SizedBox(width: SwadSpacing.sm),
        Switch(
            value: coupon.isActive && !isExpired,
            onChanged: isExpired ? null : (_) => onToggle()),
        IconButton(
            icon: const Icon(Icons.edit_outlined, size: 18),
            onPressed: onEdit),
        IconButton(
            icon: Icon(Icons.delete_outline, size: 18, color: c.crimson),
            onPressed: onDelete),
      ]),
    );
  }

  String _fmt(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';
}

// ── Coupon Dialog ─────────────────────────────────────────────────────────────

class _CouponDialog extends StatefulWidget {
  const _CouponDialog({this.coupon, required this.ref});
  final Coupon? coupon;
  final WidgetRef ref;

  @override
  State<_CouponDialog> createState() => _CouponDialogState();
}

class _CouponDialogState extends State<_CouponDialog> {
  late final _code =
      TextEditingController(text: widget.coupon?.code ?? '');
  late final _value = TextEditingController(
      text: widget.coupon?.value.toString() ?? '');
  late final _minOrder = TextEditingController(
      text: widget.coupon?.minOrder.toString() ?? '0');
  late final _maxUses = TextEditingController(
      text: widget.coupon?.maxUses?.toString() ?? '');
  late final _validFrom = TextEditingController(
      text: widget.coupon != null ? _fmt(widget.coupon!.validFrom) : '');
  late final _validTo = TextEditingController(
      text: widget.coupon != null ? _fmt(widget.coupon!.validTo) : '');
  late DiscountType _type =
      widget.coupon?.type ?? DiscountType.percentage;
  late bool _isActive = widget.coupon?.isActive ?? true;
  bool _saving = false;
  String? _error;

  String _fmt(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  @override
  void dispose() {
    _code.dispose();
    _value.dispose();
    _minOrder.dispose();
    _maxUses.dispose();
    _validFrom.dispose();
    _validTo.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.coupon != null;
    return AlertDialog(
      title: Text(isEdit ? 'Edit Coupon' : 'Add Coupon'),
      content: SizedBox(
        width: 520,
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (_error != null) ...[
              AdminFormError(_error!),
              const SizedBox(height: SwadSpacing.md),
            ],
            Row(children: [
              Expanded(
                  child: AdminInput(
                      controller: _code, label: 'Coupon Code')),
              const SizedBox(width: SwadSpacing.md),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Type',
                          style: TextStyle(
                              fontSize: 12, fontWeight: FontWeight.w600)),
                      const SizedBox(height: SwadSpacing.xs),
                      DropdownButtonFormField<DiscountType>(
                        value: _type,
                        isDense: true,
                        decoration: const InputDecoration(isDense: true),
                        items: [
                          DropdownMenuItem(
                              value: DiscountType.percentage,
                              child: const Text('Percentage (%)')),
                          DropdownMenuItem(
                              value: DiscountType.flat,
                              child: const Text('Flat Amount (Rs)')),
                        ],
                        onChanged: (v) =>
                            setState(() => _type = v ?? DiscountType.percentage),
                      ),
                    ]),
              ),
            ]),
            const SizedBox(height: SwadSpacing.md),
            Row(children: [
              Expanded(
                  child: AdminInput(
                      controller: _value,
                      label: _type == DiscountType.percentage
                          ? 'Discount %'
                          : 'Discount Amount (Rs)',
                      keyboardType: const TextInputType.numberWithOptions(
                          decimal: true))),
              const SizedBox(width: SwadSpacing.md),
              Expanded(
                  child: AdminInput(
                      controller: _minOrder,
                      label: 'Min Order (Rs)',
                      keyboardType: const TextInputType.numberWithOptions(
                          decimal: true))),
              const SizedBox(width: SwadSpacing.md),
              Expanded(
                  child: AdminInput(
                      controller: _maxUses,
                      label: 'Max Uses (blank=unlimited)',
                      keyboardType: TextInputType.number)),
            ]),
            const SizedBox(height: SwadSpacing.md),
            Row(children: [
              Expanded(
                  child: AdminInput(
                      controller: _validFrom,
                      label: 'Valid From (YYYY-MM-DD)')),
              const SizedBox(width: SwadSpacing.md),
              Expanded(
                  child: AdminInput(
                      controller: _validTo,
                      label: 'Valid To (YYYY-MM-DD)')),
            ]),
            const SizedBox(height: SwadSpacing.md),
            Row(children: [
              Checkbox(
                  value: _isActive,
                  onChanged: (v) =>
                      setState(() => _isActive = v ?? true)),
              const Text('Active'),
            ]),
          ]),
        ),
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
    if (_code.text.trim().isEmpty ||
        _validFrom.text.isEmpty ||
        _validTo.text.isEmpty) {
      setState(() => _error = 'Code, valid from and valid to are required.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final maxUses = int.tryParse(_maxUses.text.trim());
      final payload = {
        'code': _code.text.trim().toUpperCase(),
        'type': _type.wire,
        'value': double.tryParse(_value.text) ?? 0,
        'min_order': double.tryParse(_minOrder.text) ?? 0,
        if (maxUses != null) 'max_uses': maxUses,
        'valid_from': _validFrom.text.trim(),
        'valid_to': _validTo.text.trim(),
        'is_active': _isActive,
      };
      if (widget.coupon != null) {
        await widget.ref
            .read(adminServiceProvider)
            .updateCoupon(widget.coupon!.id, payload);
      } else {
        await widget.ref
            .read(adminServiceProvider)
            .createCoupon(payload);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}
