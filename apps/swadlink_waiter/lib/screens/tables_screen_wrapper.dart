import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import 'package:swadlink_core/swadlink_core.dart';
import '../providers.dart';
import '../sync/connectivity_watcher.dart';

/// Tables, served from the network when possible and from the offline mirror
/// when not.
///
/// Reading straight from the API would leave a waiter with an empty table list
/// the moment the wifi drops, which is precisely the situation the mirror
/// exists for. A successful fetch refreshes the mirror so the next offline read
/// is current.
final tablesFutureProvider =
    FutureProvider.autoDispose<List<CafeTable>>((ref) async {
  final mirror = ref.watch(driftMirrorStoreProvider);
  try {
    final fresh = await ref.watch(tableServiceProvider).list();
    await mirror.upsertTables(fresh);
    return fresh;
  } catch (_) {
    // Offline or the server is unreachable — fall back to the last synced copy.
    return mirror.tablesAll();
  }
});

class TablesScreenWrapper extends ConsumerWidget {
  const TablesScreenWrapper({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tablesAsync = ref.watch(tablesFutureProvider);
    final isOnline = ref.watch(connectivityStateProvider);
    final queuedCount = ref.watch(outboxPendingCountProvider);
    
    // We can fetch staff ID from the token store if we kept it,
    // for now we'll just omit myStaffId.

    return Scaffold(
      appBar: AppBar(
        title: const Text('Tables'),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () async {
              await ref.read(authServiceProvider).logout();
              ref.read(authStateProvider.notifier).state = false;
            },
          )
        ],
      ),
      body: TablesScreen(
        tables: tablesAsync.valueOrNull ?? [],
        loading: tablesAsync.isLoading,
        isOnline: isOnline,
        queuedCount: queuedCount,
        onTableTap: (table) {
          context.go('/tables/${table.id}/order');
        },
      ),
    );
  }
}
