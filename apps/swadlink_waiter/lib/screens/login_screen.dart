import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import '../providers.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});
  @override ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _code = TextEditingController();
  final _staff = TextEditingController();
  final _password = TextEditingController();
  Map<String, dynamic>? _cafe;
  String? _error;
  bool _busy = false;

  @override void initState() { super.initState(); _code.text = ref.read(selectedCafeCodeProvider) ?? ''; }
  @override void dispose() { _code.dispose(); _staff.dispose(); _password.dispose(); super.dispose(); }

  Future<void> _resolve() async {
    setState(() { _busy = true; _error = null; });
    try {
      final data = await ref.read(cafeServiceProvider).resolveWaiterCode(_code.text);
      final cafe = Map<String, dynamic>.from(data['cafe'] as Map);
      await ref.read(sharedPreferencesProvider).setString('selectedCafeCode', _code.text.trim().toLowerCase());
      ref.read(selectedCafeCodeProvider.notifier).state = _code.text.trim().toLowerCase();
      setState(() => _cafe = cafe);
    } on ApiException catch (e) { setState(() => _error = e.message); }
    finally { if (mounted) setState(() => _busy = false); }
  }

  Future<void> _login() async {
    setState(() { _busy = true; _error = null; });
    try {
      final user = await ref.read(authServiceProvider).staffLogin(staffId: _staff.text, password: _password.text, cafeCode: _code.text, deviceId: ref.read(deviceIdProvider), deviceLabel: 'SwadLink Waiter', platform: 'android');
      if (user.role != UserRole.waiter && user.role != UserRole.staff) {
        throw const ApiException(code: 'ROLE_NOT_ALLOWED', message: 'This account cannot use the waiter app.');
      }
      ref.read(authStateProvider.notifier).state = true;
    } on ApiException catch (e) { setState(() => _error = e.message); }
    catch (_) { setState(() => _error = 'Could not reach SwadLink. Check your connection and try again.'); }
    finally { if (mounted) setState(() => _busy = false); }
  }

  @override Widget build(BuildContext context) {
    return Scaffold(body: SafeArea(child: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 440), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const SwadBrandLogo(size: SwadLogoSize.lg, subtitle: 'Waiter'),
      const SizedBox(height: 32),
      Text(_cafe == null ? 'Connect to your café' : 'Staff sign in', style: Theme.of(context).textTheme.headlineSmall),
      const SizedBox(height: 8), Text(_cafe == null ? 'Enter the café code shared by your manager.' : 'You are connecting to ${_cafe!['name']}.', style: Theme.of(context).textTheme.bodyMedium),
      const SizedBox(height: 24),
      if (_cafe == null) ...[
        TextField(key: const ValueKey('cafe-code'), controller: _code, textCapitalization: TextCapitalization.none, decoration: const InputDecoration(labelText: 'Café code', hintText: 'e.g. thamel-roastery')),
        const SizedBox(height: 16), FilledButton(onPressed: _busy ? null : _resolve, child: Text(_busy ? 'Checking…' : 'Continue')),
      ] else ...[
        TextField(key: const ValueKey('login-staff-id'), controller: _staff, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Staff ID')),
        const SizedBox(height: 12), TextField(key: const ValueKey('login-password'), controller: _password, obscureText: true, autofillHints: const [AutofillHints.password], decoration: const InputDecoration(labelText: 'Password')),
        const SizedBox(height: 16), FilledButton(onPressed: _busy ? null : _login, child: Text(_busy ? 'Signing in…' : 'Sign in')),
        TextButton(onPressed: _busy ? null : () => setState(() { _cafe = null; _error = null; }), child: const Text('Change café')),
        Text('Forgot your password? Ask your café manager to reset it from Staff Management.', textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
      ],
      if (_error != null) Padding(padding: const EdgeInsets.only(top: 16), child: SwadNotice(message: _error!, tone: StatusTone.danger)),
    ]))))));
  }
}
