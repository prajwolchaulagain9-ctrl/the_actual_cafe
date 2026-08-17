import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import '../providers.dart';
import 'waiter_shell.dart';

final availabilityProvider = FutureProvider.autoDispose<bool>((ref) async => (await ref.watch(authServiceProvider).availability())['available'] as bool? ?? true);
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});
  @override Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider).valueOrNull; final available = ref.watch(availabilityProvider).valueOrNull ?? true;
    final permission = ref.watch(notificationPermissionProvider);
    return Scaffold(appBar: const WaiterHeader(title: 'Account'), body: ListView(padding: const EdgeInsets.all(16), children: [
      ListTile(leading: const CircleAvatar(child: Icon(Icons.person)), title: Text(user?.name ?? 'Staff'), subtitle: Text(user?.staffId ?? '')),
      SwitchListTile(value: available, onChanged: (v) async { await ref.read(authServiceProvider).setAvailability(v); ref.invalidate(availabilityProvider); }, title: Text(available ? 'Available' : 'Off shift'), subtitle: const Text('Off-shift staff keep console access but do not receive unassigned work alerts.')),
      const Divider(), ListTile(leading: const Icon(Icons.notifications_active_outlined), title: const Text('Send test alert'), subtitle: const Text('Checks server delivery and this device registration.'), onTap: () async { await ref.read(authServiceProvider).sendTestAlert(); if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Test alert requested.'))); }),
      ListTile(leading: Icon(permission == false ? Icons.notifications_off_outlined : Icons.notifications_outlined), title: Text(permission == false ? 'Notifications blocked' : 'Notification diagnostics'), subtitle: Text(permission == false ? 'Allow notifications in Android settings to receive calls and ready orders.' : 'Permission granted · device registration active after sign-in.'), trailing: permission == false ? const Icon(Icons.open_in_new) : const Icon(Icons.check_circle_outline), onTap: permission == false ? () => launchUrl(Uri.parse('app-settings:')) : null),
      ListTile(leading: const Icon(Icons.password), title: const Text('Change password'), onTap: () => context.push('/setup-password')),
      ListTile(leading: const Icon(Icons.storefront), title: const Text('Change café'), onTap: () async { await ref.read(authServiceProvider).logout(); await ref.read(sharedPreferencesProvider).remove('selectedCafeCode'); ref.read(selectedCafeCodeProvider.notifier).state = null; ref.read(authStateProvider.notifier).state = false; }),
      ListTile(leading: const Icon(Icons.logout), title: const Text('Log out'), onTap: () async { await ref.read(authServiceProvider).logout(); ref.read(authStateProvider.notifier).state = false; }),
    ]));
  }
}
