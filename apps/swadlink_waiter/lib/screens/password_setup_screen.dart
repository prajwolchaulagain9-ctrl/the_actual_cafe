import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_core/swadlink_core.dart';
import '../providers.dart';

class PasswordSetupScreen extends ConsumerStatefulWidget {
  const PasswordSetupScreen({super.key});
  @override ConsumerState<PasswordSetupScreen> createState() => _PasswordSetupState();
}

class _PasswordSetupState extends ConsumerState<PasswordSetupScreen> {
  final first = TextEditingController(); final second = TextEditingController();
  String? error; bool busy = false;
  @override void dispose() { first.dispose(); second.dispose(); super.dispose(); }
  Future<void> save() async {
    if (first.text != second.text) { setState(() => error = 'Passwords do not match.'); return; }
    setState(() { busy = true; error = null; });
    try { await ref.read(authServiceProvider).setupPassword(newPassword: first.text); ref.invalidate(currentUserProvider); if (mounted) context.go('/pos'); }
    on ApiException catch (e) { setState(() => error = e.message); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Set your password')),
    body: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 440),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Text('Create a private password before starting your shift.'), const SizedBox(height: 20),
        TextField(controller: first, obscureText: true, decoration: const InputDecoration(labelText: 'New password')), const SizedBox(height: 12),
        TextField(controller: second, obscureText: true, decoration: const InputDecoration(labelText: 'Confirm password')),
        if (error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error!, style: TextStyle(color: Theme.of(context).colorScheme.error))),
        const SizedBox(height: 20), FilledButton(onPressed: busy ? null : save, child: Text(busy ? 'Saving…' : 'Save password')),
      ]),
    ))),
  );
}
