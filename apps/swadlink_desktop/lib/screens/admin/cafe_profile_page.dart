import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import '../admin_screen.dart';
import 'admin_shared.dart';

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminCafeProfilePage extends ConsumerStatefulWidget {
  const AdminCafeProfilePage({super.key});

  @override
  ConsumerState<AdminCafeProfilePage> createState() =>
      _AdminCafeProfilePageState();
}

class _AdminCafeProfilePageState
    extends ConsumerState<AdminCafeProfilePage> {
  // Controllers initialised from profile when it loads
  final _name = TextEditingController();
  final _description = TextEditingController();
  final _address = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _vatNumber = TextEditingController();

  bool _loaded = false;
  bool _saving = false;
  String? _error;
  String? _success;

  @override
  void dispose() {
    _name.dispose();
    _description.dispose();
    _address.dispose();
    _phone.dispose();
    _email.dispose();
    _vatNumber.dispose();
    super.dispose();
  }

  void _loadFromProfile(CafeProfileData p) {
    if (_loaded) return;
    _loaded = true;
    _name.text = p.name;
    _description.text = p.description ?? '';
    _address.text = p.address ?? '';
    _phone.text = p.phone ?? '';
    _email.text = p.email ?? '';
    _vatNumber.text = p.vatNumber ?? '';
  }

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(adminCafeProfileProvider);

    // Seed text fields once
    if (profileAsync.value != null) {
      _loadFromProfile(profileAsync.value!);
    }

    return AdminPageScaffold(
      title: 'Café Profile',
      subtitle: 'Business info, branding and plan details',
      onRefresh: () async => ref.invalidate(adminCafeProfileProvider),
      child: Column(
        children: [
          // Plan banner
          profileAsync.when(
            data: (p) {
              if (p == null) return const SizedBox.shrink();
              return _PlanBanner(profile: p);
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
          const SizedBox(height: SwadSpacing.xl),

          // Basic info
          AdminSection(
            title: 'Basic Information',
            subtitle: 'Displayed to customers on QR menus and receipts',
            child: Column(children: [
              if (_error != null) ...[
                AdminFormError(_error!),
                const SizedBox(height: SwadSpacing.md),
              ],
              if (_success != null) ...[
                _SuccessBanner(_success!),
                const SizedBox(height: SwadSpacing.md),
              ],
              Row(children: [
                Expanded(
                    child: AdminInput(
                        controller: _name, label: 'Café Name')),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                    child: AdminInput(
                        controller: _phone,
                        label: 'Phone',
                        keyboardType: TextInputType.phone)),
              ]),
              const SizedBox(height: SwadSpacing.md),
              AdminInput(
                  controller: _email,
                  label: 'Email',
                  keyboardType: TextInputType.emailAddress),
              const SizedBox(height: SwadSpacing.md),
              AdminInput(controller: _address, label: 'Address'),
              const SizedBox(height: SwadSpacing.md),
              AdminInput(
                  controller: _description,
                  label: 'Description (optional)'),
              const SizedBox(height: SwadSpacing.md),
              AdminInput(
                  controller: _vatNumber,
                  label: 'VAT / PAN Number (optional)'),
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
          ),
          const SizedBox(height: SwadSpacing.xl),

          // Read-only profile card
          profileAsync.when(
            data: (p) {
              if (p == null) return const SizedBox.shrink();
              return AdminSection(
                title: 'Account Details',
                subtitle: 'These cannot be changed from the till',
                child: Column(children: [
                  _ReadRow('Plan', p.planTier.toUpperCase()),
                  if (p.planExpiresAt != null)
                    _ReadRow('Plan Expires',
                        _fmt(p.planExpiresAt!)),
                  if (p.daysRemaining != null)
                    _ReadRow('Days Remaining',
                        '${p.daysRemaining} days'),
                  if (p.maxTables != null)
                    _ReadRow('Table Limit', '${p.maxTables}'),
                ]),
              );
            },
            loading: () => const CircularProgressIndicator(),
            error: (e, _) => AdminFormError(e.toString()),
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _error = null;
      _success = null;
    });
    try {
      await ref.read(cafeServiceProvider).updateProfile(
            name: _name.text.trim().isNotEmpty ? _name.text.trim() : null,
            description: _description.text.trim().isNotEmpty
                ? _description.text.trim()
                : null,
            address: _address.text.trim().isNotEmpty
                ? _address.text.trim()
                : null,
            phone:
                _phone.text.trim().isNotEmpty ? _phone.text.trim() : null,
            email:
                _email.text.trim().isNotEmpty ? _email.text.trim() : null,
            vatNumber: _vatNumber.text.trim().isNotEmpty
                ? _vatNumber.text.trim()
                : null,
          );
      ref.invalidate(adminCafeProfileProvider);
      if (mounted) setState(() => _success = 'Profile saved successfully.');
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String _fmt(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';
}

// ── Plan Banner ────────────────────────────────────────────────────────────────

class _PlanBanner extends StatelessWidget {
  const _PlanBanner({required this.profile});
  final CafeProfileData profile;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final isTrial = profile.planTier == 'trial';
    final days = profile.daysRemaining;
    final isExpired = days != null && days < 0;
    final (bg, fg, icon) = isExpired
        ? (c.crimsonLight, c.crimson, Icons.error_outline)
        : isTrial
            ? (c.turmericLight, c.turmeric, Icons.info_outline)
            : (c.forestLight, c.forestDark, Icons.verified_outlined);

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.lg),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        border: Border.all(color: fg.withValues(alpha: 0.3)),
      ),
      child: Row(children: [
        Icon(icon, color: fg, size: 22),
        const SizedBox(width: SwadSpacing.md),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(
              profile.planTier.toUpperCase() + ' Plan',
              style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 14,
                  color: fg),
            ),
            if (days != null)
              Text(
                isExpired
                    ? 'Plan expired ${-days} days ago. Contact Swad Link to reactivate.'
                    : '$days days remaining until ${profile.planExpiresAt != null ? _fmt(profile.planExpiresAt!) : 'expiry'}',
                style: TextStyle(fontSize: 12, color: fg),
              ),
          ]),
        ),
        if (profile.maxTables != null)
          Container(
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.md, vertical: SwadSpacing.xs),
            decoration: BoxDecoration(
              color: fg.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(SwadRadius.pill),
            ),
            child: Text('${profile.maxTables} tables max',
                style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: fg)),
          ),
      ]),
    );
  }

  String _fmt(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';
}

// ── Helpers ───────────────────────────────────────────────────────────────────

class _ReadRow extends StatelessWidget {
  const _ReadRow(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Padding(
      padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
      child: Row(children: [
        Expanded(
            child: Text(label,
                style: TextStyle(fontSize: 13, color: c.inkSoft))),
        Text(value,
            style: const TextStyle(
                fontWeight: FontWeight.w600, fontSize: 13)),
      ]),
    );
  }
}

class _SuccessBanner extends StatelessWidget {
  const _SuccessBanner(this.message);
  final String message;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
          color: c.forestLight,
          borderRadius: BorderRadius.circular(SwadRadius.md)),
      child: Text(message,
          style: TextStyle(
              color: c.forestDark,
              fontSize: 12,
              fontWeight: FontWeight.w600)),
    );
  }
}
