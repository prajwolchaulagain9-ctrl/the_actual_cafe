import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Provider ──────────────────────────────────────────────────────────────────

final _staffListProvider = FutureProvider.autoDispose<List<StaffMember>>(
    (ref) => ref.watch(adminServiceProvider).staff());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminStaffPage extends ConsumerWidget {
  const AdminStaffPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final staff = ref.watch(_staffListProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Staff',
      subtitle: 'Manage your team — add members, update details, control access',
      onRefresh: () async => ref.invalidate(_staffListProvider),
      actions: [
        FilledButton.icon(
          icon: const Icon(Icons.person_add_outlined, size: 16),
          label: const Text('Add Staff'),
          onPressed: () => _showCreateDialog(context, ref),
        ),
      ],
      child: Column(
        children: [
          // KPI
          staff.when(
            data: (list) {
              final active = list.where((s) => s.isActive).length;
              final locked = list.where((s) => s.isLocked).length;
              return Row(children: [
                Expanded(
                    child: StatCard(
                        label: 'Total Staff',
                        value: '${list.length}',
                        icon: Icons.badge_outlined)),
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
                        label: 'Locked',
                        value: '$locked',
                        icon: Icons.lock_outlined,
                        accent: locked > 0 ? c.crimson : c.inkSoft)),
              ]);
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
          const SizedBox(height: SwadSpacing.xl),

          // Staff list
          AdminSection(
            title: 'Team Members',
            padding: EdgeInsets.zero,
            child: AdminAsync<List<StaffMember>>(
              value: staff,
              onRetry: () => ref.invalidate(_staffListProvider),
              emptyTitle: 'No staff yet',
              emptyHint: 'Add your first staff member to get started.',
              data: (list) => Column(
                children: list.asMap().entries.map((e) {
                  final s = e.value;
                  final isLast = e.key == list.length - 1;
                  return _StaffRow(
                    member: s,
                    isLast: isLast,
                    onDeactivate: () => _deactivate(context, ref, s),
                    onUnlock: () => _unlock(ref, s),
                    onResetPw: () =>
                        _resetPassword(context, ref, s),
                    onToggleAnalytics: () =>
                        _toggleAnalytics(ref, s),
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

  Future<void> _showCreateDialog(
      BuildContext context, WidgetRef ref) async {
    await showDialog(
      context: context,
      builder: (ctx) => _CreateStaffDialog(ref: ref),
    );
    ref.invalidate(_staffListProvider);
  }

  Future<void> _deactivate(
      BuildContext context, WidgetRef ref, StaffMember s) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Deactivate ${s.name}?'),
        content: const Text(
            'They will no longer be able to log in. This can be reversed.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: context.swad.crimson),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Deactivate'),
          ),
        ],
      ),
    );
    if (ok == true) {
      try {
        await ref.read(adminServiceProvider).deactivateStaff(s.id);
        ref.invalidate(_staffListProvider);
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Failed: $e')));
        }
      }
    }
  }

  Future<void> _unlock(WidgetRef ref, StaffMember s) async {
    try {
      await ref.read(adminServiceProvider).unlockStaff(s.id);
      ref.invalidate(_staffListProvider);
    } catch (_) {}
  }

  Future<void> _resetPassword(
      BuildContext context, WidgetRef ref, StaffMember s) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Reset password for ${s.name}?'),
        content: const Text(
            'A new temporary password will be assigned. They must change it on next login.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Reset'),
          ),
        ],
      ),
    );
    if (ok == true) {
      try {
        await ref.read(adminServiceProvider).resetStaffPassword(s.id);
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Password reset successfully.')));
        }
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Failed: $e')));
        }
      }
    }
  }

  Future<void> _toggleAnalytics(WidgetRef ref, StaffMember s) async {
    try {
      await ref
          .read(adminServiceProvider)
          .toggleStaffAnalytics(s.id, !s.canViewAnalytics);
      ref.invalidate(_staffListProvider);
    } catch (_) {}
  }
}

// ── Staff Row ─────────────────────────────────────────────────────────────────

class _StaffRow extends StatelessWidget {
  const _StaffRow({
    required this.member,
    required this.isLast,
    required this.onDeactivate,
    required this.onUnlock,
    required this.onResetPw,
    required this.onToggleAnalytics,
  });

  final StaffMember member;
  final bool isLast;
  final VoidCallback onDeactivate;
  final VoidCallback onUnlock;
  final VoidCallback onResetPw;
  final VoidCallback onToggleAnalytics;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final initials = member.name.isNotEmpty
        ? member.name[0].toUpperCase()
        : '?';
    final roleLabel = _roleLabel(member.role);

    return Container(
      decoration: isLast
          ? null
          : BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.lg, vertical: SwadSpacing.md),
      child: Row(children: [
        // Avatar
        Stack(children: [
          CircleAvatar(
            radius: 20,
            backgroundColor: member.isActive ? c.saffronLight : c.paperDark,
            child: Text(initials,
                style: TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                    color:
                        member.isActive ? c.saffronDark : c.inkSoft)),
          ),
          if (member.isLocked)
            Positioned(
              bottom: 0,
              right: 0,
              child: Container(
                width: 14,
                height: 14,
                decoration: BoxDecoration(
                    color: c.crimson,
                    shape: BoxShape.circle,
                    border: Border.all(color: c.paper, width: 1.5)),
                child: const Icon(Icons.lock, size: 8, color: Colors.white),
              ),
            ),
        ]),
        const SizedBox(width: SwadSpacing.md),
        // Name + meta
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text(member.name,
                  style: const TextStyle(
                      fontWeight: FontWeight.bold, fontSize: 13)),
              const SizedBox(width: SwadSpacing.xs),
              if (!member.isActive)
                StatusPill(label: 'INACTIVE', tone: StatusTone.neutral),
              if (member.isLocked)
                Padding(
                  padding: const EdgeInsets.only(left: SwadSpacing.xs),
                  child: StatusPill(label: 'LOCKED', tone: StatusTone.danger),
                ),
            ]),
            Text(
              [
                if (member.staffId != null) member.staffId!,
                roleLabel,
                if (member.phone != null) member.phone!,
              ].join(' · '),
              style: TextStyle(fontSize: 11, color: c.inkSoft),
            ),
          ]),
        ),
        // Analytics toggle
        Tooltip(
          message: member.canViewAnalytics
              ? 'Analytics access on — tap to revoke'
              : 'Analytics access off — tap to grant',
          child: InkWell(
            onTap: onToggleAnalytics,
            borderRadius: BorderRadius.circular(SwadRadius.sm),
            child: Padding(
              padding: const EdgeInsets.all(4),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Icon(
                  Icons.bar_chart_outlined,
                  size: 16,
                  color: member.canViewAnalytics ? c.saffron : c.inkSoft,
                ),
              ]),
            ),
          ),
        ),
        const SizedBox(width: SwadSpacing.xs),
        // Action buttons
        if (member.isLocked)
          TextButton.icon(
            icon: const Icon(Icons.lock_open_outlined, size: 14),
            label: const Text('Unlock'),
            onPressed: onUnlock,
          ),
        PopupMenuButton<String>(
          icon: const Icon(Icons.more_vert, size: 18),
          onSelected: (v) {
            if (v == 'reset') onResetPw();
            if (v == 'deactivate') onDeactivate();
          },
          itemBuilder: (ctx) => [
            const PopupMenuItem(
                value: 'reset', child: Text('Reset Password')),
            PopupMenuItem(
              value: 'deactivate',
              child: Text(member.isActive ? 'Deactivate' : 'Already inactive',
                  style: TextStyle(
                      color: member.isActive ? c.crimson : c.inkSoft)),
            ),
          ],
        ),
      ]),
    );
  }

  String _roleLabel(UserRole role) => switch (role) {
        UserRole.cafeOwner => 'Owner',
        UserRole.branchAdmin => 'Branch Admin',
        UserRole.admin => 'Admin',
        UserRole.staff => 'Staff',
        UserRole.waiter => 'Waiter',
        UserRole.kitchenStaff => 'Kitchen',
        UserRole.cashier => 'Cashier',
        _ => role.wire,
      };
}

// ── Create Staff Dialog ────────────────────────────────────────────────────────

class _CreateStaffDialog extends StatefulWidget {
  const _CreateStaffDialog({required this.ref});
  final WidgetRef ref;

  @override
  State<_CreateStaffDialog> createState() => _CreateStaffDialogState();
}

class _CreateStaffDialogState extends State<_CreateStaffDialog> {
  final _username = TextEditingController();
  final _password = TextEditingController();
  bool _saving = false;
  bool _showPw = false;
  String? _error;

  @override
  void dispose() {
    _username.dispose();
    _password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Add Staff Member'),
      content: SizedBox(
        width: 420,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_error != null) ...[
            AdminFormError(_error!),
            const SizedBox(height: SwadSpacing.md),
          ],
          AdminInput(controller: _username, label: 'Username'),
          const SizedBox(height: SwadSpacing.md),
          AdminInput(
            controller: _password,
            label: 'Temporary Password',
            keyboardType: TextInputType.visiblePassword,
            suffix: IconButton(
              icon: Icon(_showPw ? Icons.visibility_off : Icons.visibility,
                  size: 18),
              onPressed: () =>
                  setState(() => _showPw = !_showPw),
            ),
          ),
          const SizedBox(height: SwadSpacing.sm),
          Text(
            'The staff member should change this password after first login.',
            style: TextStyle(
                fontSize: 11,
                color: context.swad.inkSoft),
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
              : const Text('Add'),
        ),
      ],
    );
  }

  Future<void> _save() async {
    if (_username.text.trim().isEmpty || _password.text.isEmpty) {
      setState(() => _error = 'Username and password are required.');
      return;
    }
    if (_password.text.length < 6) {
      setState(() => _error = 'Password must be at least 6 characters.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.ref.read(adminServiceProvider).createStaff(
            username: _username.text.trim(),
            password: _password.text,
          );
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}
