import 'dart:async';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_db/swadlink_db.dart';
import 'sync/connectivity_watcher.dart';

// Provides the SharedPreferences instance (must be overridden in main)
final sharedPreferencesProvider = Provider<SharedPreferences>((ref) {
  throw UnimplementedError('Initialize provider in main');
});

final authStateProvider = StateProvider<bool>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  return prefs.getString('accessToken') != null;
});

// Provides the sqlite database File (must be overridden in main)
final databaseFileProvider = Provider<File>((ref) {
  throw UnimplementedError('Initialize provider in main');
});

// The local Drift DB connection
final swadlinkDatabaseProvider = Provider<SwadlinkDatabase>((ref) {
  final file = ref.watch(databaseFileProvider);
  return SwadlinkDatabase(openFileConnection(file));
});

// TokenStore using SharedPreferences.
class SharedPreferencesTokenStore implements TokenStore {
  final SharedPreferences _prefs;
  SharedPreferencesTokenStore(this._prefs);

  @override
  Future<String?> readAccessToken() async => _prefs.getString('accessToken');

  @override
  Future<String?> readRefreshToken() async => _prefs.getString('refreshToken');

  @override
  Future<void> writeTokens({required String accessToken, required String refreshToken}) async {
    await _prefs.setString('accessToken', accessToken);
    await _prefs.setString('refreshToken', refreshToken);
  }

  @override
  Future<void> clear() async {
    await _prefs.remove('accessToken');
    await _prefs.remove('refreshToken');
  }

  @override
  Future<String?> readActiveBranchId() async => _prefs.getString('activeBranchId');

  @override
  Future<void> writeActiveBranchId(String? branchId) async {
    if (branchId == null) {
      await _prefs.remove('activeBranchId');
    } else {
      await _prefs.setString('activeBranchId', branchId);
    }
  }
}

final tokenStoreProvider = Provider<TokenStore>((ref) {
  return SharedPreferencesTokenStore(ref.watch(sharedPreferencesProvider));
});

/// Origin of the SwadLink backend, e.g. `http://192.168.1.71:3000`.
///
/// Override at build time:
///   flutter run --dart-define=SWADLINK_HOST=http://192.168.1.71:3000
///
/// The default, `10.0.2.2`, is the Android emulator's alias for the host
/// machine's localhost. A PHYSICAL PHONE CANNOT RESOLVE IT — on real hardware
/// this must be the dev machine's LAN IP, and `npm run dev -- -H 0.0.0.0` must
/// be running so the backend listens on more than localhost.
const swadlinkHost = String.fromEnvironment(
  'SWADLINK_HOST',
  defaultValue: 'http://10.0.2.2:3000',
);

/// REST base. next.config.mjs rewrites /api/v1/:path* -> /api/:path*, so the
/// client targets /api/v1 exactly like the web app does.
final apiBaseUrlProvider = Provider<String>((ref) => '$swadlinkHost/api/v1');

/// Socket.io origin. Deliberately NOT the /api/v1 base — socket.io attaches at
/// the root, so handing it the REST base connects to the wrong path.
final socketOriginProvider = Provider<String>((ref) => swadlinkHost);

final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(
    baseUrl: ref.watch(apiBaseUrlProvider),
    tokenStore: ref.watch(tokenStoreProvider),
  );
});

// Stores
final driftOutboxStoreProvider = Provider<DriftOutboxStore>((ref) {
  return DriftOutboxStore(ref.watch(swadlinkDatabaseProvider));
});

final driftMirrorStoreProvider = Provider<DriftMirrorStore>((ref) {
  return DriftMirrorStore(ref.watch(swadlinkDatabaseProvider));
});

// Services
final authServiceProvider = Provider<AuthService>((ref) {
  return AuthService(ref.watch(apiClientProvider));
});

final cafeServiceProvider = Provider<CafeService>((ref) => CafeService(ref.watch(apiClientProvider)));

/// A cafe must be selected before staff credentials are accepted.  This is kept
/// separately from the session so changing a code never logs out existing phones.
final selectedCafeCodeProvider = StateProvider<String?>((ref) =>
    ref.watch(sharedPreferencesProvider).getString('selectedCafeCode'));

final deviceIdProvider = Provider<String>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  final existing = prefs.getString('mobileDeviceId');
  if (existing != null) return existing;
  final generated = 'waiter-${DateTime.now().microsecondsSinceEpoch.toRadixString(36)}';
  unawaited(prefs.setString('mobileDeviceId', generated));
  return generated;
});

final notificationPermissionProvider = StateProvider<bool?>((ref) => null);
final pendingNotificationRouteProvider = StateProvider<String?>((ref) => null);

/// Who is signed in.
///
/// The app's whole notion of identity used to be `authStateProvider`, a bool —
/// so no screen could say whose shift it was, and `TablesScreen.myStaffId` (which
/// marks a waiter's own section) could never be filled in.
///
/// Watches [authStateProvider] so signing out drops the cached user rather than
/// leaving the previous waiter's name in the header. Failure resolves to null:
/// an unreachable /auth/me must not block a waiter who is already authenticated
/// and needs to work offline.
final currentUserProvider = FutureProvider<AuthUser?>((ref) async {
  if (!ref.watch(authStateProvider)) return null;
  try {
    return await ref.watch(authServiceProvider).me();
  } catch (_) {
    return null;
  }
});

final orderServiceProvider = Provider<OrderService>((ref) {
  return OrderService(ref.watch(apiClientProvider));
});

final tableServiceProvider = Provider<TableService>((ref) {
  return TableService(ref.watch(apiClientProvider));
});

final menuServiceProvider = Provider<MenuService>((ref) {
  return MenuService(ref.watch(apiClientProvider));
});

final notificationServiceProvider = Provider<NotificationService>((ref) {
  return NotificationService(ref.watch(apiClientProvider));
});

// RealtimeService
final realtimeServiceProvider = Provider<RealtimeService>((ref) {
  return RealtimeService(
    // Origin, not the /api/v1 base — see socketOriginProvider.
    baseUrl: ref.watch(socketOriginProvider),
    fetchToken: () => ref.read(authServiceProvider).socketToken(),
  );
});


/// Station identifier, used as the bill-number prefix and the idempotency-key
/// namespace. MUST be unique per device within a cafe: two devices sharing a
/// code mint colliding bill numbers, and `bill_number` is globally `@unique`
/// server-side, so the loser is rejected on sync and parked — money taken with
/// no server record.
///
/// Persisted on first run so it survives reinstall-free restarts. Replace the
/// generated value with the server-issued `billing_devices.device_code` once
/// device registration exists.
final deviceCodeProvider = Provider<String>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  final existing = prefs.getString('deviceCode');
  if (existing != null && existing.isNotEmpty) return existing;
  // Short, collision-resistant enough for a handful of devices per cafe, and
  // stable from here on because it is written back immediately.
  final generated =
      'W${DateTime.now().microsecondsSinceEpoch.toRadixString(36).toUpperCase()}';
  unawaited(prefs.setString('deviceCode', generated));
  return generated;
});

/// Resumes the bill-number sequence from the durable high-water mark.
///
/// Async because it reads SQLite. Consumers MUST wait for it — see
/// [billingServiceProvider].
final minterFutureProvider = FutureProvider<OfflineBillNumberMinter>((ref) async {
  return BillingService.resumeMinter(
    outbox: ref.watch(driftOutboxStoreProvider),
    deviceCode: ref.watch(deviceCodeProvider),
  );
});

/// Billing is unavailable until the minter has resumed from disk.
///
/// Deliberately throws rather than falling back to a fresh minter: a fallback
/// would start the day's sequence at 001 again and reprint bill numbers the
/// customer is already holding. Callers should watch [minterFutureProvider]
/// and show a brief loading state instead.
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

// SyncEngine
//
// The pusher is the single most dangerous function in this app: SyncEngine
// treats [SyncOutcome.accepted] as proof the server has the mutation and then
// DELETES the outbox row (outbox.dart drain()). Returning `accepted` on a path
// that did not actually reach the server destroys a settled bill — money taken
// from a customer with no record anywhere. Never return `accepted` except
// immediately after a 2xx.
final syncEngineProvider = Provider<SyncEngine>((ref) {
  final outboxStore = ref.watch(driftOutboxStoreProvider);
  return SyncEngine(
    store: outboxStore,
    push: (entry) => pushOutboxEntry(
      entry: entry,
      api: ref.read(apiClientProvider),
      store: outboxStore,
    ),
  );
});

// `pushOutboxEntry` used to be defined here. It now lives in swadlink_core
// (src/offline/outbox_pusher.dart) because the desktop app needs the same
// function, and two copies of the code that decides whether a settled bill may
// be deleted would be two chances to lose a customer's money. It arrives via the
// `swadlink_core` import above, so `package:swadlink_waiter/providers.dart`
// still exports it for test/outbox_pusher_test.dart.
