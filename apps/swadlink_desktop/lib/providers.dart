import 'dart:async';
import 'dart:io';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_core/swadlink_core.dart';
// Prefixed: swadlink_db generates a Drift table class also called `CafeSettings`,
// which collides with the API model. The model is what this app passes around;
// the Drift class is an implementation detail of the mirror.
import 'package:swadlink_db/swadlink_db.dart' hide CafeSettings;

import 'printing.dart';

// ── Bootstrap: overridden in main() ──────────────────────────────────────────

final sharedPreferencesProvider = Provider<SharedPreferences>((ref) {
  throw UnimplementedError('Override sharedPreferencesProvider in main()');
});

final databaseFileProvider = Provider<File>((ref) {
  throw UnimplementedError('Override databaseFileProvider in main()');
});

final swadlinkDatabaseProvider = Provider<SwadlinkDatabase>((ref) {
  return SwadlinkDatabase(openFileConnection(ref.watch(databaseFileProvider)));
});

// ── Backend host ─────────────────────────────────────────────────────────────

/// Origin of the SwadLink backend, e.g. `http://192.168.1.71:3000`.
///
/// Override at build time:
///   flutter run --dart-define=SWADLINK_HOST=http://192.168.1.71:3000
///
/// Same mechanism as the waiter app deliberately: two different host-config
/// conventions across two apps is how one ends up pointing somewhere nobody
/// intended. `localhost` is right for the till (it runs on the same LAN as the
/// backend, often the same machine) — unlike a phone, which cannot resolve it.
const swadlinkHost = String.fromEnvironment(
  'SWADLINK_HOST',
  defaultValue: 'http://localhost:3000',
);

/// REST base. next.config.mjs rewrites /api/v1/:path* -> /api/:path*.
final apiBaseUrlProvider = Provider<String>((ref) => '$swadlinkHost/api/v1');

/// Socket.io origin. Deliberately NOT the /api/v1 base — socket.io attaches at
/// the root, so handing it the REST base connects to the wrong path and live
/// updates silently never arrive. That bug shipped in the waiter app once.
final socketOriginProvider = Provider<String>((ref) => swadlinkHost);

// ── Session ──────────────────────────────────────────────────────────────────

class SharedPreferencesTokenStore implements TokenStore {
  SharedPreferencesTokenStore(this._prefs);
  final SharedPreferences _prefs;

  @override
  Future<String?> readAccessToken() async => _prefs.getString('accessToken');

  @override
  Future<String?> readRefreshToken() async => _prefs.getString('refreshToken');

  @override
  Future<void> writeTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await _prefs.setString('accessToken', accessToken);
    await _prefs.setString('refreshToken', refreshToken);
  }

  @override
  Future<void> clear() async {
    await _prefs.remove('accessToken');
    await _prefs.remove('refreshToken');
  }

  @override
  Future<String?> readActiveBranchId() async =>
      _prefs.getString('activeBranchId');

  @override
  Future<void> writeActiveBranchId(String? branchId) async {
    if (branchId == null) {
      await _prefs.remove('activeBranchId');
    } else {
      await _prefs.setString('activeBranchId', branchId);
    }
  }
}

final tokenStoreProvider = Provider<TokenStore>(
    (ref) => SharedPreferencesTokenStore(ref.watch(sharedPreferencesProvider)));

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient(
      baseUrl: ref.watch(apiBaseUrlProvider),
      tokenStore: ref.watch(tokenStoreProvider),
    ));

final signedInProvider = StateProvider<bool>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  return prefs.getString('accessToken') != null;
});

// ── Stores ───────────────────────────────────────────────────────────────────

final driftOutboxStoreProvider = Provider<DriftOutboxStore>(
    (ref) => DriftOutboxStore(ref.watch(swadlinkDatabaseProvider)));

final driftMirrorStoreProvider = Provider<DriftMirrorStore>(
    (ref) => DriftMirrorStore(ref.watch(swadlinkDatabaseProvider)));

// ── Services ─────────────────────────────────────────────────────────────────

final authServiceProvider =
    Provider<AuthService>((ref) => AuthService(ref.watch(apiClientProvider)));
final orderServiceProvider =
    Provider<OrderService>((ref) => OrderService(ref.watch(apiClientProvider)));
final menuServiceProvider =
    Provider<MenuService>((ref) => MenuService(ref.watch(apiClientProvider)));
final tableServiceProvider =
    Provider<TableService>((ref) => TableService(ref.watch(apiClientProvider)));
final customerServiceProvider = Provider<CustomerService>(
    (ref) => CustomerService(ref.watch(apiClientProvider)));
final cafeServiceProvider =
    Provider<CafeService>((ref) => CafeService(ref.watch(apiClientProvider)));
final reportServiceProvider = Provider<ReportService>(
    (ref) => ReportService(ref.watch(apiClientProvider)));
final adminServiceProvider =
    Provider<AdminService>((ref) => AdminService(ref.watch(apiClientProvider)));
final staffServiceProvider =
    Provider<StaffService>((ref) => StaffService(ref.watch(apiClientProvider)));

final realtimeServiceProvider = Provider<RealtimeService>((ref) => RealtimeService(
      // Origin, not the /api/v1 base — see socketOriginProvider.
      baseUrl: ref.watch(socketOriginProvider),
      fetchToken: () => ref.read(authServiceProvider).socketToken(),
    ));

// ── Station identity ─────────────────────────────────────────────────────────

/// Station identifier, used as the bill-number prefix and the idempotency-key
/// namespace. MUST be unique per device within a cafe: two devices sharing a
/// code mint colliding bill numbers, and `bill_number` is globally `@unique`
/// server-side, so the loser is rejected on sync and parked — money taken with
/// no server record.
///
/// The `D` prefix distinguishes a desktop till from a waiter handset (`W`), so
/// even a misconfigured pair of devices cannot collide.
final deviceCodeProvider = Provider<String>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  final existing = prefs.getString('deviceCode');
  if (existing != null && existing.isNotEmpty) return existing;
  final generated =
      'D${DateTime.now().microsecondsSinceEpoch.toRadixString(36).toUpperCase()}';
  unawaited(prefs.setString('deviceCode', generated));
  return generated;
});

// ── Connectivity ─────────────────────────────────────────────────────────────

final connectivityStateProvider = StateProvider<bool>((ref) => true);
final outboxPendingCountProvider = StateProvider<int>((ref) => 0);
final outboxParkedCountProvider = StateProvider<int>((ref) => 0);
final syncingProvider = StateProvider<bool>((ref) => false);

// ── Billing ──────────────────────────────────────────────────────────────────

/// Resumes the bill-number sequence from the durable high-water mark.
///
/// Async because it reads SQLite. Consumers MUST wait for it — see
/// [billingServiceProvider].
final minterFutureProvider = FutureProvider<OfflineBillNumberMinter>((ref) {
  return BillingService.resumeMinter(
    outbox: ref.watch(driftOutboxStoreProvider),
    deviceCode: ref.watch(deviceCodeProvider),
  );
});

/// Billing is unavailable until the minter has resumed from disk.
///
/// Deliberately throws rather than falling back to a fresh minter: a fallback
/// would restart the day's sequence at 001 and reprint bill numbers customers
/// are already holding.
final billingServiceProvider = Provider<BillingService>((ref) {
  final minter = ref.watch(minterFutureProvider).valueOrNull;
  if (minter == null) {
    throw StateError(
      'BillingService requested before the bill-number minter resumed. '
      'Watch minterFutureProvider and wait for it to load.',
    );
  }
  return BillingService(
    orders: ref.watch(orderServiceProvider),
    outbox: ref.watch(driftOutboxStoreProvider),
    minter: minter,
    deviceCode: ref.watch(deviceCodeProvider),
    isOnline: () => ref.read(connectivityStateProvider),
  );
});

// ── Active Orders ────────────────────────────────────────────────────────────

/// Fetches all currently active (unbilled) orders so the cashier can settle
/// tables opened by waiters.
///
/// We fetch a broad window (confirmed + preparing + ready + served) because a
/// cashier at a till needs to see everything the kitchen is working on, not
/// just one status bucket. The list is filtered client-side to exclude paid
/// orders.
final activeOrdersProvider = FutureProvider<List<Order>>((ref) async {
  final svc = ref.watch(orderServiceProvider);
  // Fetch recent orders across the active statuses. The server returns them
  // newest-first; 50 is plenty for a single shift.
  final orders = await svc.list(limit: 50);
  return orders
      .where((o) => !o.status.isTerminal && o.paymentStatus != PaymentStatus.paid)
      .toList();
});

// ── Menu Data ─────────────────────────────────────────────────────────────────────

/// Drains the outbox.
///
/// The pusher is [pushOutboxEntry] from swadlink_core — shared with the waiter
/// app, and asserted by `apps/swadlink_waiter/test/outbox_pusher_test.dart`
/// against a fake HTTP adapter. Do not inline a local copy here: SyncEngine
/// DELETES a row on [SyncOutcome.accepted], so a pusher that reports success
/// without a 2xx destroys a settled bill.
final syncEngineProvider = Provider<SyncEngine>((ref) {
  final store = ref.watch(driftOutboxStoreProvider);
  return SyncEngine(
    store: store,
    push: (entry) => pushOutboxEntry(
      entry: entry,
      api: ref.read(apiClientProvider),
      store: store,
    ),
  );
});

/// Watches connectivity, drains the outbox when the network returns, and keeps
/// the queue counters fresh for the UI.
class DesktopSyncCoordinator {
  DesktopSyncCoordinator(this._ref);
  final Ref _ref;

  StreamSubscription<List<ConnectivityResult>>? _sub;
  Timer? _poll;

  void start() {
    _sub = Connectivity().onConnectivityChanged.listen((results) async {
      final isOnline = !results.contains(ConnectivityResult.none);
      final wasOnline = _ref.read(connectivityStateProvider);
      _ref.read(connectivityStateProvider.notifier).state = isOnline;

      // Only act on the transition. A connectivity event fires repeatedly on a
      // flaky WiFi adapter, and re-entrant drains are wasted work (SyncEngine
      // guards against overlap, but the mirror refresh does not).
      if (isOnline && !wasOnline) await drainNow();
    });

    _poll = Timer.periodic(const Duration(seconds: 2), (_) => _refreshCounts());
  }

  /// Drains the queue and refreshes the offline mirror.
  Future<void> drainNow() async {
    _ref.read(syncingProvider.notifier).state = true;
    try {
      await _ref.read(syncEngineProvider).drain();
      // Refresh reference data too: a till that has been offline for a shift has
      // a stale menu, and stale prices are a billing error.
      try {
        await _ref
            .read(driftMirrorStoreProvider)
            .refreshAll(_ref.read(apiClientProvider));
      } catch (_) {
        // A failed mirror refresh is cosmetic — the queue drain is what matters,
        // and it already happened. Never let this throw away that result.
      }
    } finally {
      _ref.read(syncingProvider.notifier).state = false;
      await _refreshCounts();
    }
  }

  Future<void> _refreshCounts() async {
    final store = _ref.read(driftOutboxStoreProvider);
    final pending = await store.pendingCount();
    if (_ref.read(outboxPendingCountProvider) != pending) {
      _ref.read(outboxPendingCountProvider.notifier).state = pending;
    }
    final parked = (await store.parked()).length;
    if (_ref.read(outboxParkedCountProvider) != parked) {
      _ref.read(outboxParkedCountProvider.notifier).state = parked;
    }
  }

  void stop() {
    _sub?.cancel();
    _poll?.cancel();
  }
}

final syncCoordinatorProvider = Provider<DesktopSyncCoordinator>((ref) {
  final c = DesktopSyncCoordinator(ref);
  ref.onDispose(c.stop);
  return c;
});

// ── Printing ─────────────────────────────────────────────────────────────────

final printerProfileStoreProvider = Provider<PrinterProfileStore>(
    (ref) => PrinterProfileStore(ref.watch(sharedPreferencesProvider)));

/// The station's configured printer, or null if setup has not happened.
final printerProfileProvider = StateProvider<PrinterProfile?>(
    (ref) => ref.watch(printerProfileStoreProvider).load());

/// Prints a settled bill.
///
/// Returns a [PrintResult] rather than throwing: a print failure must NEVER
/// unwind a settlement. The money is already taken and the sale is already in
/// the outbox — the correct response to a paper jam is "reprint", not "void".
final receiptPrinterProvider = Provider<ReceiptPrinter>((ref) => ReceiptPrinter(
      profileOf: () => ref.read(printerProfileProvider),
      transportFor: transportFor,
    ));

// ── Menu / tables, offline-first ─────────────────────────────────────────────

/// Menu items, server-first with a mirror fallback.
///
/// Order matters: try the network, and fall back to the mirror on ANY failure.
/// The reverse (mirror first) would show yesterday's prices to a till that has
/// a perfectly good connection.
final menuItemsProvider = FutureProvider<List<MenuItem>>((ref) async {
  final mirror = ref.watch(driftMirrorStoreProvider);
  if (ref.watch(connectivityStateProvider)) {
    try {
      final items = await ref.watch(menuServiceProvider).items();
      await mirror.upsertMenuItems(items);
      return items;
    } catch (_) {
      // Fall through to the mirror.
    }
  }
  return mirror.menuItemsAll();
});

final categoriesProvider = FutureProvider<List<Category>>((ref) async {
  final mirror = ref.watch(driftMirrorStoreProvider);
  if (ref.watch(connectivityStateProvider)) {
    try {
      final cats = await ref.watch(menuServiceProvider).categories();
      await mirror.upsertCategories(cats);
      return cats;
    } catch (_) {
      // Fall through to the mirror.
    }
  }
  return mirror.categoriesAll();
});

final tablesProvider = FutureProvider<List<CafeTable>>((ref) async {
  final mirror = ref.watch(driftMirrorStoreProvider);
  if (ref.watch(connectivityStateProvider)) {
    try {
      final tables = await ref.watch(tableServiceProvider).list();
      await mirror.upsertTables(tables);
      return tables;
    } catch (_) {
      // Fall through to the mirror.
    }
  }
  return mirror.tablesAll();
});

final cafeSettingsProvider = FutureProvider<CafeSettings?>((ref) async {
  final mirror = ref.watch(driftMirrorStoreProvider);
  if (ref.watch(connectivityStateProvider)) {
    try {
      final settings = await ref.watch(cafeServiceProvider).settings();
      await mirror.upsertCafeSettings(settings);
      return settings;
    } catch (_) {
      // Fall through to the mirror.
    }
  }
  return mirror.cafeSettingsGet();
});

// ── Cart ─────────────────────────────────────────────────────────────────────

final cartProvider = StateProvider<Cart>((ref) => const Cart());

// ── Customers ────────────────────────────────────────────────────────────────

/// Customer search, for attaching one to a bill.
///
/// Server-only, with no mirror fallback: khata and loyalty both hinge on the
/// balance being current, and a cached balance is exactly the figure that must
/// not be trusted when deciding whether to extend credit. Offline, the picker
/// says so rather than showing a stale tab.
///
/// autoDispose so a shift's worth of searches does not accumulate in memory.
final customerSearchProvider =
    FutureProvider.autoDispose.family<List<Customer>, String>((ref, query) async {
  final trimmed = query.trim();
  return ref.watch(customerServiceProvider).list(
        search: trimmed.isEmpty ? null : trimmed,
      );
});
