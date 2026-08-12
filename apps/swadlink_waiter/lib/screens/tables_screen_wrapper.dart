import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import 'package:swadlink_core/swadlink_core.dart';
import '../providers.dart';
import '../sync/connectivity_watcher.dart';
import 'waiter_shell.dart';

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
    // Marks this waiter's own section. Null until /auth/me resolves, which
    // TablesScreen already treats as "mark nothing".
    final myStaffId = ref.watch(currentUserProvider).valueOrNull?.staffId;

    return Scaffold(
      // The bell and sign-out move into the shared header; alerts now also have
      // a permanent home in the bottom bar.
      appBar: const WaiterHeader(title: 'Tables'),
      body: RefreshIndicator(
        // Pull to refresh: a waiter watching for a table to free up should not
        // have to hunt for a button.
        onRefresh: () async => ref.invalidate(tablesFutureProvider),
        child: TablesScreen(
          tables: tablesAsync.valueOrNull ?? [],
          loading: tablesAsync.isLoading && tablesAsync.valueOrNull == null,
          isOnline: isOnline,
          queuedCount: queuedCount,
          myStaffId: myStaffId,
          // push, not go: the order screen is a step forward, and `pop` after
          // submitting has to land back here. The previous mix of `go` here and
          // `pop` there left the back stack inconsistent.
          onTableTap: (table) => context.push('/tables/${table.id}/order'),
        ),
      ),
    );
  }
}
