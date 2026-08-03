import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

/// Till sign-in.
///
/// Email/password rather than the waiter app's staff-id/PIN: a till is operated
/// by a cashier or manager with a full account, and it is the surface that
/// reaches the admin screens.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  var _busy = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(authServiceProvider).login(
            email: _email.text,
            password: _password.text,
          );
      ref.read(signedInProvider.notifier).state = true;
      // Warm the mirror immediately: a till that signs in on a good connection
      // and then loses it must already hold the menu it needs to keep billing.
      unawaited(ref.read(syncCoordinatorProvider).drainNow());
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (e) {
      setState(() => _error = 'Could not reach the server. $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(SwadSpacing.xl),
            children: [
              Text('SwadLink',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      fontSize: 32,
                      fontWeight: FontWeight.bold,
                      color: c.saffron)),
              const SizedBox(height: SwadSpacing.xs),
              Text('Billing station',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: c.inkSoft)),
              const SizedBox(height: SwadSpacing.xxl),
              TextField(
                key: const ValueKey('login-email'),
                controller: _email,
                autofocus: true,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Email'),
                onSubmitted: (_) => _submit(),
              ),
              const SizedBox(height: SwadSpacing.lg),
              TextField(
                key: const ValueKey('login-password'),
                controller: _password,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password'),
                onSubmitted: (_) => _submit(),
              ),
              if (_error != null) ...[
                const SizedBox(height: SwadSpacing.lg),
                Text(_error!, style: TextStyle(color: c.crimson, fontSize: 13)),
              ],
              const SizedBox(height: SwadSpacing.xl),
              FilledButton(
                key: const ValueKey('login-submit'),
                onPressed: _busy ? null : _submit,
                child: Text(_busy ? 'Signing in…' : 'Sign in'),
              ),
              const SizedBox(height: SwadSpacing.md),
              Text('Server: $swadlinkHost',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 11, color: c.inkSoft)),
            ],
          ),
        ),
      ),
    );
  }
}
