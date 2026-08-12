import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

class AdminSecurityPage extends ConsumerStatefulWidget {
  const AdminSecurityPage({super.key});

  @override
  ConsumerState<AdminSecurityPage> createState() => _AdminSecurityPageState();
}

class _AdminSecurityPageState extends ConsumerState<AdminSecurityPage> {
  // Change password section
  final _currentPw = TextEditingController();
  final _newPw = TextEditingController();
  final _confirmPw = TextEditingController();
  bool _showCurrent = false;
  bool _showNew = false;
  bool _savingPw = false;
  String? _pwError;
  String? _pwSuccess;

  @override
  void dispose() {
    _currentPw.dispose();
    _newPw.dispose();
    _confirmPw.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Security',
      subtitle: 'Password management and session control',
      child: Column(
        children: [
          // Change password
          AdminSection(
            title: 'Change Password',
            subtitle: 'Update your account password',
            child: Column(children: [
              if (_pwError != null) ...[
                AdminFormError(_pwError!),
                const SizedBox(height: SwadSpacing.md),
              ],
              if (_pwSuccess != null) ...[
                _SuccessBanner(_pwSuccess!),
                const SizedBox(height: SwadSpacing.md),
              ],
              AdminInput(
                controller: _currentPw,
                label: 'Current Password',
                keyboardType: TextInputType.visiblePassword,
                suffix: IconButton(
                  icon: Icon(
                      _showCurrent
                          ? Icons.visibility_off
                          : Icons.visibility,
                      size: 18),
                  onPressed: () =>
                      setState(() => _showCurrent = !_showCurrent),
                ),
              ),
              const SizedBox(height: SwadSpacing.md),
              Row(children: [
                Expanded(
                  child: AdminInput(
                    controller: _newPw,
                    label: 'New Password',
                    keyboardType: TextInputType.visiblePassword,
                    suffix: IconButton(
                      icon: Icon(
                          _showNew
                              ? Icons.visibility_off
                              : Icons.visibility,
                          size: 18),
                      onPressed: () =>
                          setState(() => _showNew = !_showNew),
                    ),
                  ),
                ),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                  child: AdminInput(
                    controller: _confirmPw,
                    label: 'Confirm New Password',
                    keyboardType: TextInputType.visiblePassword,
                  ),
                ),
              ]),
              const SizedBox(height: SwadSpacing.lg),
              Row(mainAxisAlignment: MainAxisAlignment.end, children: [
                FilledButton(
                  onPressed: _savingPw ? null : _changePassword,
                  child: _savingPw
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2))
                      : const Text('Change Password'),
                ),
              ]),
            ]),
          ),
          const SizedBox(height: SwadSpacing.xl),

          // Security info cards
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(
              child: AdminSection(
                title: 'Session Security',
                child: Column(children: [
                  _SecurityInfoRow(
                    icon: Icons.devices_outlined,
                    iconColor: c.saffron,
                    title: 'Device Sessions',
                    body:
                        'You are signed in on this till. Other sessions are managed from the web admin panel.',
                  ),
                  const Divider(),
                  _SecurityInfoRow(
                    icon: Icons.vpn_key_outlined,
                    iconColor: c.forest,
                    title: 'JWT Tokens',
                    body:
                        'Tokens are stored securely on-device and refreshed automatically. Logging out clears all tokens.',
                  ),
                ]),
              ),
            ),
            const SizedBox(width: SwadSpacing.lg),
            Expanded(
              child: AdminSection(
                title: 'Best Practices',
                child: Column(children: [
                  _SecurityInfoRow(
                    icon: Icons.lock_outline,
                    iconColor: c.saffron,
                    title: 'Strong Passwords',
                    body:
                        'Use at least 8 characters, mixing letters, numbers and symbols.',
                  ),
                  const Divider(),
                  _SecurityInfoRow(
                    icon: Icons.people_outline,
                    iconColor: c.turmeric,
                    title: 'Shared Devices',
                    body:
                        'Always log out when leaving the till unattended. Never share credentials.',
                  ),
                  const Divider(),
                  _SecurityInfoRow(
                    icon: Icons.warning_amber_outlined,
                    iconColor: c.crimson,
                    title: 'Suspicious Activity',
                    body:
                        'Report unusual logins or locked accounts to your manager immediately.',
                  ),
                ]),
              ),
            ),
          ]),
          const SizedBox(height: SwadSpacing.xl),

          // Sign out
          AdminSection(
            title: 'Sign Out',
            subtitle: 'End your session on this device',
            child: Row(children: [
              Expanded(
                child: Text(
                  'Signing out will clear your session tokens. The POS will return to the login screen.',
                  style: TextStyle(fontSize: 13, color: c.inkSoft),
                ),
              ),
              const SizedBox(width: SwadSpacing.xl),
              OutlinedButton.icon(
                icon: const Icon(Icons.logout, size: 16),
                label: const Text('Sign Out'),
                style: OutlinedButton.styleFrom(
                    foregroundColor: c.crimson,
                    side: BorderSide(color: c.crimson)),
                onPressed: () => _signOut(context),
              ),
            ]),
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }

  Future<void> _changePassword() async {
    setState(() {
      _pwError = null;
      _pwSuccess = null;
    });
    if (_currentPw.text.isEmpty || _newPw.text.isEmpty) {
      setState(() => _pwError = 'All fields are required.');
      return;
    }
    if (_newPw.text != _confirmPw.text) {
      setState(() => _pwError = 'New passwords do not match.');
      return;
    }
    if (_newPw.text.length < 6) {
      setState(() => _pwError = 'Password must be at least 6 characters.');
      return;
    }
    setState(() => _savingPw = true);
    try {
      await ref.read(authServiceProvider).changePassword(
            currentPassword: _currentPw.text,
            newPassword: _newPw.text,
          );
      _currentPw.clear();
      _newPw.clear();
      _confirmPw.clear();
      if (mounted) {
        setState(() => _pwSuccess = 'Password changed successfully.');
      }
    } catch (e) {
      setState(() => _pwError = e.toString());
    } finally {
      if (mounted) setState(() => _savingPw = false);
    }
  }

  Future<void> _signOut(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign Out?'),
        content: const Text(
            'You will be returned to the login screen. Any unsynced bills will remain in the queue.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: context.swad.crimson),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
    if (ok == true && context.mounted) {
      await ref.read(authServiceProvider).logout();
      ref.read(signedInProvider.notifier).state = false;
    }
  }
}

class _SecurityInfoRow extends StatelessWidget {
  const _SecurityInfoRow({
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
            Text(body,
                style: TextStyle(fontSize: 12, color: c.inkSoft, height: 1.4)),
          ]),
        ),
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
