import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_waiter/providers.dart';

/// These tests exist because the shell's first version compiled cleanly while
/// being badly wrong: the outbox pusher returned `accepted` for settlements it
/// never sent, which makes SyncEngine delete a paid bill. `flutter analyze`
/// cannot see that class of defect, so it has to be asserted.
void main() {
  late Directory tempDir;
  late ProviderContainer container;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    tempDir = await Directory.systemTemp.createTemp('waiter_test_');

    container = ProviderContainer(overrides: [
      sharedPreferencesProvider.overrideWithValue(prefs),
      databaseFileProvider
          .overrideWithValue(File('${tempDir.path}/test.sqlite')),
    ]);
  });

  tearDown(() async {
    // Close the Drift connection before deleting the file, or Windows keeps
    // the handle open and the delete fails.
    await container.read(swadlinkDatabaseProvider).close();
    container.dispose();
    await tempDir.delete(recursive: true);
  });

  group('deviceCode', () {
    test('is stable across reads', () {
      // Bill numbers are prefixed with this and `bill_number` is globally
      // unique server-side. A code that changed between reads would mint
      // colliding numbers.
      final first = container.read(deviceCodeProvider);
      final second = container.read(deviceCodeProvider);
      expect(first, second);
      expect(first, isNotEmpty);
    });

    test('is persisted so a restart reuses it', () async {
      final original = container.read(deviceCodeProvider);
      final prefs = await SharedPreferences.getInstance();
      // Give the unawaited write a turn to land.
      await Future<void>.delayed(Duration.zero);
      expect(prefs.getString('deviceCode'), original);
    });

    test('an already-stored code is honoured rather than regenerated', () async {
      SharedPreferences.setMockInitialValues({'deviceCode': 'W-EXISTING'});
      final prefs = await SharedPreferences.getInstance();
      final c = ProviderContainer(overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        databaseFileProvider
            .overrideWithValue(File('${tempDir.path}/other.sqlite')),
      ]);
      addTearDown(() async {
        await c.read(swadlinkDatabaseProvider).close();
        c.dispose();
      });

      expect(c.read(deviceCodeProvider), 'W-EXISTING');
    });
  });

  group('billingServiceProvider', () {
    test('refuses to build before the minter has resumed', () {
      // The dangerous alternative is falling back to a fresh minter, which
      // restarts the day's sequence at 001 and reprints bill numbers the
      // customer is already holding.
      expect(
        () => container.read(billingServiceProvider),
        throwsA(isA<StateError>()),
      );
    });

    test('builds once the minter resolves', () async {
      await container.read(minterFutureProvider.future);
      expect(container.read(billingServiceProvider), isA<BillingService>());
    });

    test('resumes the sequence from the durable high-water mark', () async {
      // Mirrors the Phase 1 defect end-to-end: a settled bill syncs and is
      // removed from the outbox, then the app restarts. The minter must carry
      // on from the mark rather than reissuing 001.
      final store = container.read(driftOutboxStoreProvider);
      final device = container.read(deviceCodeProvider);
      final today = DateTime.now();
      final day = '${today.year}'
          '${today.month.toString().padLeft(2, '0')}'
          '${today.day.toString().padLeft(2, '0')}';

      await store.add(OutboxEntry(
        id: 'pay-1',
        kind: OutboxKind.settleOrder,
        idempotencyKey: '$device-pay-1',
        payload: const {'payment_method': 'cash'},
        createdAt: today,
        billNumber: 'B$day-$device-004',
      ));
      await store.remove('pay-1'); // the sync that loses the row

      final minter = await container.read(minterFutureProvider.future);
      expect(minter.next(now: today), 'B$day-$device-005');
    });
  });

  group('backend host', () {
    test('REST base carries /api/v1, socket origin does not', () {
      // RealtimeService documents baseUrl as "Origin only — not the /api/v1
      // base. Socket.io attaches at the root." Passing the REST base connects
      // the socket to the wrong path, and it fails at runtime on a device
      // rather than in analysis.
      final rest = container.read(apiBaseUrlProvider);
      final socket = container.read(socketOriginProvider);

      expect(rest, endsWith('/api/v1'));
      expect(socket, isNot(contains('/api/v1')));
      expect(rest, startsWith(socket));
    });

    test('defaults to the emulator alias', () {
      // 10.0.2.2 is the emulator's alias for the host's localhost. A physical
      // phone cannot resolve it — that is what --dart-define=SWADLINK_HOST is
      // for, and what the hardware runbook exists to catch.
      expect(swadlinkHost, 'http://10.0.2.2:3000');
    });
  });

  group('notification channels', () {
    test('only the call-waiter class bypasses Do Not Disturb', () {
      // Dropping bypassDnd to make the code compile silently downgrades the
      // loudest channel to behave like the quietest.
      expect(NotificationChannel.urgentService.bypassDnd, isTrue);
      expect(NotificationChannel.kitchenReady.bypassDnd, isFalse);
      expect(NotificationChannel.newOrder.bypassDnd, isFalse);
      expect(NotificationChannel.general.bypassDnd, isFalse);
    });

    test('a call-waiter event routes to the urgent channel', () {
      expect(NotificationChannel.forEvent('order:call_waiter'),
          NotificationChannel.urgentService);
      expect(NotificationChannel.forEvent('notification:escalated'),
          NotificationChannel.urgentService);
    });

    test('an unknown event falls back to general rather than vanishing', () {
      expect(NotificationChannel.forEvent('something:new'),
          NotificationChannel.general);
    });

    test('each alerting channel has a distinct sound', () {
      // A waiter identifies the event without looking at the screen.
      final sounds = [
        NotificationChannel.urgentService.sound,
        NotificationChannel.kitchenReady.sound,
        NotificationChannel.newOrder.sound,
      ];
      expect(sounds.whereType<String>().toSet().length, 3);
    });
  });
}
