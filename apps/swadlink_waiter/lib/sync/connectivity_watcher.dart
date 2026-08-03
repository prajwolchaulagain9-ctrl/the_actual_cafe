import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers.dart';

final connectivityStateProvider = StateProvider<bool>((ref) {
  // Assume online initially, the watcher will update it quickly
  return true;
});

final outboxPendingCountProvider = StateProvider<int>((ref) => 0);

/// Watches connectivity and triggers SyncEngine.drain() when network returns.
class ConnectivityWatcher {
  final Ref _ref;
  StreamSubscription? _sub;
  Timer? _pollingTimer;

  ConnectivityWatcher(this._ref);

  void start() {
    _sub = Connectivity().onConnectivityChanged.listen((results) async {
      final isOnline = !results.contains(ConnectivityResult.none);
      final wasOnline = _ref.read(connectivityStateProvider);
      
      _ref.read(connectivityStateProvider.notifier).state = isOnline;

      if (isOnline && !wasOnline) {
        // Network returned, drain outbox and refresh mirror
        _ref.read(syncEngineProvider).drain();
        await _ref.read(driftMirrorStoreProvider).refreshAll(_ref.read(apiClientProvider));
      }
    });

    // Poll the pending count so the UI can update
    _pollingTimer = Timer.periodic(const Duration(seconds: 2), (_) async {
      final count = await _ref.read(driftOutboxStoreProvider).pendingCount();
      if (_ref.read(outboxPendingCountProvider) != count) {
        _ref.read(outboxPendingCountProvider.notifier).state = count;
      }
    });
  }

  void stop() {
    _sub?.cancel();
    _pollingTimer?.cancel();
  }
}

final connectivityWatcherProvider = Provider<ConnectivityWatcher>((ref) {
  final watcher = ConnectivityWatcher(ref);
  ref.onDispose(() => watcher.stop());
  return watcher;
});
