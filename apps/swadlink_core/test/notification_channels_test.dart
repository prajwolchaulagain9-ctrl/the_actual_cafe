import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// Notification routing decides whether a waiter hears a customer calling from
/// across a loud room. Getting a channel wrong is not a cosmetic bug: Android
/// channels are immutable once created, so a mistake ships until uninstall.
void main() {
  final t0 = DateTime.utc(2026, 8, 1, 12);

  group('channel taxonomy', () {
    test('four channels, each with a distinct id', () {
      final ids = NotificationChannel.values.map((c) => c.id).toSet();
      expect(ids.length, NotificationChannel.values.length);
      expect(ids, containsAll(['urgent_service', 'kitchen_ready', 'new_order', 'general']));
    });

    test('only the urgent channel bypasses Do Not Disturb', () {
      // A waiter who silenced their phone still needs a customer call. Nothing
      // else earns that privilege — over-using it trains people to mute the app.
      expect(NotificationChannel.urgentService.bypassDnd, isTrue);
      for (final c in NotificationChannel.values
          .where((c) => c != NotificationChannel.urgentService)) {
        expect(c.bypassDnd, isFalse, reason: c.id);
      }
    });

    test('urgent uses max importance', () {
      expect(NotificationChannel.urgentService.importance, ChannelImportance.max);
    });

    test('alerting channels have distinct sounds', () {
      // The point is that a waiter can tell "customer waiting" from "food up"
      // without looking at the screen.
      final sounds = [
        NotificationChannel.urgentService.sound,
        NotificationChannel.kitchenReady.sound,
        NotificationChannel.newOrder.sound,
      ];
      expect(sounds.every((s) => s != null), isTrue);
      expect(sounds.toSet().length, 3, reason: 'sounds must be distinguishable');
    });

    test('general is quiet and does not vibrate', () {
      expect(NotificationChannel.general.sound, isNull);
      expect(NotificationChannel.general.vibrate, isFalse);
    });

    test('every alerting channel vibrates', () {
      // A cafe is loud; sound alone is not enough.
      for (final c in NotificationChannel.values
          .where((c) => c != NotificationChannel.general)) {
        expect(c.vibrate, isTrue, reason: c.id);
      }
    });
  });

  group('event routing', () {
    test('a call-waiter event is urgent', () {
      expect(NotificationChannel.forEvent('notification:call_waiter'),
          NotificationChannel.urgentService);
    });

    test('an escalation is urgent, whatever it escalated from', () {
      expect(NotificationChannel.forEvent('notification:escalated'),
          NotificationChannel.urgentService);
    });

    test('order ready goes to the kitchen-ready channel', () {
      expect(NotificationChannel.forEvent('order:ready'),
          NotificationChannel.kitchenReady);
    });

    test('a new order and a new KOT go to the new-order channel', () {
      expect(NotificationChannel.forEvent('order:new'),
          NotificationChannel.newOrder);
      expect(NotificationChannel.forEvent('kot:updated'),
          NotificationChannel.newOrder);
    });

    test('an unrecognised event falls back to general, never dropped', () {
      // A notification nobody sees is worse than one in the wrong channel.
      expect(NotificationChannel.forEvent('something:invented_later'),
          NotificationChannel.general);
      expect(NotificationChannel.forEvent(''), NotificationChannel.general);
    });

    test('routes every event the server actually emits', () {
      // Names taken from the emitToStaff/emitToTable call sites in
      // frontend/app/api. None may land somewhere absurd.
      const serverEvents = [
        'order:new', 'order:updated', 'order:status', 'order:paid',
        'order:item_status', 'order:item_updated', 'order:item_removed',
        'kot:updated', 'kot:item_status',
        'table:created', 'table:updated', 'table:staff_assigned',
        'notification:call_waiter', 'notification:acknowledged',
        'notification:escalated',
      ];
      for (final e in serverEvents) {
        expect(NotificationChannel.forEvent(e), isNotNull, reason: e);
      }
      expect(NotificationChannel.forEvent('notification:call_waiter'),
          NotificationChannel.urgentService);
      expect(NotificationChannel.forEvent('table:updated'),
          NotificationChannel.general);
    });
  });

  group('role routing', () {
    test('a customer call alerts waiters and floor staff', () {
      expect(
          NotificationRouting.shouldAlert(
              eventType: 'notification:call_waiter', role: UserRole.waiter),
          isTrue);
      expect(
          NotificationRouting.shouldAlert(
              eventType: 'notification:call_waiter', role: UserRole.staff),
          isTrue);
    });

    test('a new ticket alerts the kitchen, not a waiter mid-service', () {
      // A waiter's phone buzzing for every kitchen ticket is how people mute
      // the app entirely.
      expect(
          NotificationRouting.shouldAlert(
              eventType: 'order:new', role: UserRole.kitchenStaff),
          isTrue);
      expect(
          NotificationRouting.shouldAlert(
              eventType: 'order:new', role: UserRole.waiter),
          isFalse);
    });

    test('food ready alerts the waiter who runs it, not the kitchen', () {
      expect(
          NotificationRouting.shouldAlert(
              eventType: 'order:ready', role: UserRole.waiter),
          isTrue);
      expect(
          NotificationRouting.shouldAlert(
              eventType: 'order:ready', role: UserRole.kitchenStaff),
          isFalse);
    });

    test('managers are never alerted, even for urgent events', () {
      // Mirrors SILENT_ROLES in the web StaffNotificationProvider: an owner
      // spectating the staff portal must not get floor alerts.
      for (final role in [
        UserRole.cafeOwner, UserRole.admin, UserRole.branchAdmin,
        UserRole.platformAdmin,
      ]) {
        expect(
            NotificationRouting.shouldAlert(
                eventType: 'notification:call_waiter', role: role),
            isFalse,
            reason: role.wire);
      }
    });

    test('a customer is never alerted by a staff event', () {
      expect(
          NotificationRouting.shouldAlert(
              eventType: 'order:new', role: UserRole.customer),
          isFalse);
    });
  });

  group('escalation ladder', () {
    const ladder = EscalationLadder();

    test('repeats on a widening interval', () {
      // A single buzz is missed constantly in a loud cafe.
      expect(ladder.nextRepeatAfter(0), const Duration(seconds: 30));
      expect(ladder.nextRepeatAfter(1), const Duration(seconds: 60));
      expect(ladder.nextRepeatAfter(2), const Duration(seconds: 120));
    });

    test('stops repeating after the cap', () {
      // Beyond this it is nagging, and escalation takes over.
      expect(ladder.nextRepeatAfter(3), isNull);
      expect(ladder.nextRepeatAfter(10), isNull);
    });

    test('a repeat is due only once the interval has elapsed', () {
      expect(
          ladder.isRepeatDue(
              lastAlertedAt: t0,
              now: t0.add(const Duration(seconds: 20)),
              repeatsSoFar: 0),
          isFalse);
      expect(
          ladder.isRepeatDue(
              lastAlertedAt: t0,
              now: t0.add(const Duration(seconds: 31)),
              repeatsSoFar: 0),
          isTrue);
    });

    test('escalates an unanswered alert after three minutes', () {
      expect(
          ladder.shouldEscalate(
              createdAt: t0,
              now: t0.add(const Duration(minutes: 2)),
              acknowledged: false),
          isFalse);
      expect(
          ladder.shouldEscalate(
              createdAt: t0,
              now: t0.add(const Duration(minutes: 3)),
              acknowledged: false),
          isTrue);
    });

    test('an acknowledged alert never escalates', () {
      // The whole point of acknowledging is that someone took it.
      expect(
          ladder.shouldEscalate(
              createdAt: t0,
              now: t0.add(const Duration(hours: 1)),
              acknowledged: true),
          isFalse);
    });

    test('the ladder is configurable for a quieter venue', () {
      const gentle = EscalationLadder(
        firstRepeat: Duration(minutes: 1),
        escalateAfter: Duration(minutes: 10),
        maxRepeats: 1,
      );
      expect(gentle.nextRepeatAfter(0), const Duration(minutes: 1));
      expect(gentle.nextRepeatAfter(1), isNull);
    });
  });

  group('LocalAlert', () {
    AppNotification notification(String eventType) =>
        AppNotification.fromJson({
          'id': 'n1',
          'event_type': eventType,
          'title': 'Table 7 needs help',
          'message': 'A customer called for a waiter',
          'status': 'pending',
          'created_at': '2026-08-01T12:00:00.000Z',
          'order_id': 'ord-1',
        });

    test('builds from a server notification and picks the channel', () {
      final alert = LocalAlert.fromNotification(
          notification('notification:call_waiter'));
      expect(alert.channel, NotificationChannel.urgentService);
      expect(alert.title, 'Table 7 needs help');
      expect(alert.orderId, 'ord-1');
    });

    test('urgent alerts must be acknowledged deliberately', () {
      // So they cannot be swiped away unread during a rush.
      expect(
          LocalAlert.fromNotification(notification('notification:call_waiter'))
              .requiresAcknowledgement,
          isTrue);
    });

    test('routine alerts can be dismissed freely', () {
      expect(
          LocalAlert.fromNotification(notification('order:new'))
              .requiresAcknowledgement,
          isFalse);
    });
  });

  group('FcmRegistration', () {
    test('serialises for the registration endpoint', () {
      const reg = FcmRegistration(
          token: 'tok-123', platform: 'android', deviceLabel: 'Till tablet');
      final json = reg.toJson();
      expect(json['token'], 'tok-123');
      expect(json['platform'], 'android');
      expect(json['device_label'], 'Till tablet');
    });

    test('omits an absent label rather than sending null', () {
      const reg = FcmRegistration(token: 't', platform: 'ios');
      expect(reg.toJson().containsKey('device_label'), isFalse);
    });
  });
}
