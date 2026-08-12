import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Provider ──────────────────────────────────────────────────────────────────

final _loyaltyRuleProvider = FutureProvider.autoDispose<LoyaltyRule?>(
    (ref) async {
  try {
    return await ref.watch(adminServiceProvider).loyaltyRule();
  } catch (_) {
    return null;
  }
});

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminLoyaltyPage extends ConsumerWidget {
  const AdminLoyaltyPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rule = ref.watch(_loyaltyRuleProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Loyalty Program',
      subtitle: 'Configure earn/redeem rates and reward rules',
      onRefresh: () async => ref.invalidate(_loyaltyRuleProvider),
      child: Column(
        children: [
          AdminAsync<LoyaltyRule?>(
            value: rule,
            isEmpty: (r) => r == null,
            onRetry: () => ref.invalidate(_loyaltyRuleProvider),
            emptyTitle: 'No loyalty rule configured',
            emptyHint: 'Contact Swad Link to enable the loyalty program.',
            data: (r) {
              if (r == null) {
                return Padding(
                  padding: const EdgeInsets.all(SwadSpacing.xl),
                  child: Column(children: [
                    Icon(Icons.redeem_outlined, size: 40,
                        color: c.inkSoft.withValues(alpha: 0.4)),
                    const SizedBox(height: SwadSpacing.md),
                    const Text('No loyalty rule configured',
                        style: TextStyle(
                            fontWeight: FontWeight.bold, fontSize: 14)),
                    const SizedBox(height: SwadSpacing.xs),
                    Text('Set up your first rule to reward loyal customers.',
                        style: TextStyle(fontSize: 12, color: c.inkSoft)),
                  ]),
                );
              }
              return _LoyaltyRuleCard(rule: r, ref: ref);
            },
          ),
          const SizedBox(height: SwadSpacing.xl),

          // How it works section
          AdminSection(
            title: 'How Loyalty Points Work',
            child: Column(children: [
              _InfoRow(
                  icon: Icons.arrow_upward,
                  iconColor: c.forest,
                  title: 'Earning Points',
                  body: 'Customers earn points for every rupee spent. '
                      'The earn rate controls how many points per Re 1.'),
              const Divider(),
              _InfoRow(
                  icon: Icons.redeem_outlined,
                  iconColor: c.saffron,
                  title: 'Redeeming Points',
                  body: 'Points can be redeemed for a discount at checkout. '
                      'The redeem rate controls Rs value per point.'),
              const Divider(),
              _InfoRow(
                  icon: Icons.timer_outlined,
                  iconColor: c.turmeric,
                  title: 'Points Expiry',
                  body:
                      'Points expire after the configured number of days of inactivity. '
                      'Set to 0 for no expiry.'),
            ]),
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: SwadSpacing.sm),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: iconColor.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(SwadRadius.sm),
          ),
          child: Icon(icon, color: iconColor, size: 18),
        ),
        const SizedBox(width: SwadSpacing.md),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title,
                style: const TextStyle(
                    fontWeight: FontWeight.bold, fontSize: 13)),
            const SizedBox(height: 2),
            Text(body, style: TextStyle(fontSize: 12, color: c.inkSoft)),
          ]),
        ),
      ]),
    );
  }
}

// ── Loyalty Rule Card ─────────────────────────────────────────────────────────

class _LoyaltyRuleCard extends StatefulWidget {
  const _LoyaltyRuleCard({required this.rule, required this.ref});
  final LoyaltyRule rule;
  final WidgetRef ref;

  @override
  State<_LoyaltyRuleCard> createState() => _LoyaltyRuleCardState();
}

class _LoyaltyRuleCardState extends State<_LoyaltyRuleCard> {
  late bool _isActive = widget.rule.isActive;
  late final _earnRate =
      TextEditingController(text: widget.rule.earnRate.toString());
  late final _redeemRate =
      TextEditingController(text: widget.rule.redeemRate.toString());
  late final _minPoints =
      TextEditingController(text: '${widget.rule.minimumPoints}');
  late final _maxDiscount = TextEditingController(
      text: widget.rule.maxDiscountAmount.toString());
  late final _maxPct = TextEditingController(
      text: widget.rule.maxDiscountPercent.toString());
  late final _expireDays = TextEditingController(
      text: widget.rule.pointsExpireDays?.toString() ?? '');
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _earnRate.dispose();
    _redeemRate.dispose();
    _minPoints.dispose();
    _maxDiscount.dispose();
    _maxPct.dispose();
    _expireDays.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return AdminSection(
      title: widget.rule.name,
      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
        Text(_isActive ? 'Active' : 'Inactive',
            style: TextStyle(fontSize: 12, color: c.inkSoft)),
        const SizedBox(width: SwadSpacing.xs),
        Switch(
          value: _isActive,
          onChanged: (v) => setState(() => _isActive = v),
        ),
      ]),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (_error != null) ...[
          AdminFormError(_error!),
          const SizedBox(height: SwadSpacing.md),
        ],
        Row(children: [
          Expanded(
              child: AdminInput(
                  controller: _earnRate,
                  label: 'Earn Rate (pts per Re 1)',
                  keyboardType: const TextInputType.numberWithOptions(
                      decimal: true))),
          const SizedBox(width: SwadSpacing.md),
          Expanded(
              child: AdminInput(
                  controller: _redeemRate,
                  label: 'Redeem Rate (Rs per point)',
                  keyboardType: const TextInputType.numberWithOptions(
                      decimal: true))),
          const SizedBox(width: SwadSpacing.md),
          Expanded(
              child: AdminInput(
                  controller: _minPoints,
                  label: 'Minimum Points to Redeem',
                  keyboardType: TextInputType.number)),
        ]),
        const SizedBox(height: SwadSpacing.md),
        Row(children: [
          Expanded(
              child: AdminInput(
                  controller: _maxDiscount,
                  label: 'Max Discount Amount (Rs)',
                  keyboardType: const TextInputType.numberWithOptions(
                      decimal: true))),
          const SizedBox(width: SwadSpacing.md),
          Expanded(
              child: AdminInput(
                  controller: _maxPct,
                  label: 'Max Discount %',
                  keyboardType: const TextInputType.numberWithOptions(
                      decimal: true))),
          const SizedBox(width: SwadSpacing.md),
          Expanded(
              child: AdminInput(
                  controller: _expireDays,
                  label: 'Points Expire After (days, 0=never)',
                  keyboardType: TextInputType.number)),
        ]),
        const SizedBox(height: SwadSpacing.lg),
        Row(mainAxisAlignment: MainAxisAlignment.end, children: [
          FilledButton(
            onPressed: _saving ? null : _save,
            child: _saving
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('Save Changes'),
          ),
        ]),
      ]),
    );
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final expire = int.tryParse(_expireDays.text.trim());
      await widget.ref.read(adminServiceProvider).updateLoyaltyRule({
        'earn_rate': double.tryParse(_earnRate.text) ?? 0,
        'redeem_rate': double.tryParse(_redeemRate.text) ?? 0,
        'minimum_points': int.tryParse(_minPoints.text) ?? 0,
        'max_discount_amount':
            double.tryParse(_maxDiscount.text) ?? 0,
        'max_discount_percent': double.tryParse(_maxPct.text) ?? 0,
        'is_active': _isActive,
        if (expire != null && expire > 0) 'points_expire_days': expire,
      });
      widget.ref.invalidate(_loyaltyRuleProvider);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Loyalty rule saved.')));
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}
