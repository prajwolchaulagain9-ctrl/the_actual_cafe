import '../models/enums.dart';
import '../models/models.dart';

/// Android notification channels.
///
/// Channels are immutable once created: their sound, importance and DND
/// behaviour are fixed at creation and can only be changed by the user, or by
/// uninstalling. So the taxonomy has to be right the first time — hence four
/// broad classes rather than one channel per event type.
///
/// On iOS these map to interruption levels and per-notification sounds.
enum NotificationChannel {
  /// A customer is waiting for a person. The loudest class: bypasses Do Not
  /// Disturb, because a waiter who has silenced their phone still needs this.
  urgentService(
    id: 'urgent_service',
    name: 'Customer needs a waiter',
    description: 'A customer has called for service. Bypasses Do Not Disturb.',
    sound: 'call_waiter',
    importance: ChannelImportance.max,
    bypassDnd: true,
    vibrate: true,
  ),

  /// Food is ready to run. Time-sensitive but not an emergency.
  kitchenReady(
    id: 'kitchen_ready',
    name: 'Food ready',
    description: 'An order is ready to be served.',
    sound: 'order_ready',
    importance: ChannelImportance.high,
    bypassDnd: false,
    vibrate: true,
  ),

  /// A new order landed. Matters to the kitchen, not to a waiter mid-service.
  newOrder(
    id: 'new_order',
    name: 'New orders',
    description: 'A new order has been placed.',
    sound: 'new_order',
    importance: ChannelImportance.high,
    bypassDnd: false,
    vibrate: true,
  ),

  /// Everything else: shift notes, admin messages.
  general(
    id: 'general',
    name: 'General',
    description: 'Updates that are not time critical.',
    sound: null,
    importance: ChannelImportance.defaultImportance,
    bypassDnd: false,
    vibrate: false,
  );

  const NotificationChannel({
    required this.id,
    required this.name,
    required this.description,
    required this.sound,
    required this.importance,
    required this.bypassDnd,
    required this.vibrate,
  });

  final String id;
  final String name;
  final String description;

  /// Bundled asset name (without extension). Null uses the system default.
  ///
  /// Distinct sounds per class matter more than they sound: a waiter learns to
  /// tell "a customer is waiting" from "food is up" without looking at the
  /// screen, which is the difference between a 10-second and a 60-second
  /// response.
  final String? sound;

  final ChannelImportance importance;
  final bool bypassDnd;
  final bool vibrate;

  /// Routes a server event to a channel.
  ///
  /// Event names come from `frontend/lib/socket-emit.ts` callers. An unknown
  /// event falls back to [general] rather than being dropped — a notification
  /// nobody sees is worse than one in the wrong channel.
  static NotificationChannel forEvent(String eventType) {
    if (eventType.contains('call_waiter')) return urgentService;
    if (eventType.contains('escalated')) return urgentService;
    if (eventType.contains('ready')) return kitchenReady;
    if (eventType.contains('order:new') || eventType.contains('order:created')) {
      return newOrder;
    }
    if (eventType.contains('kot')) return newOrder;
    return general;
  }

  /// The channel for a persisted notification.
  static NotificationChannel forNotification(AppNotification n) =>
      forEvent(n.eventType);
}

/// Maps to Android importance and iOS interruption levels.
enum ChannelImportance { min, low, defaultImportance, high, max }

/// Which roles should receive a given event.
///
/// Mirrors the server's push targeting in `frontend/app/api/orders/route.ts`
/// (waiters get "New order", kitchen staff get "New KOT"). Duplicated here so
/// the app can suppress a notification meant for someone else — a waiter's
/// phone buzzing for every kitchen ticket is how people mute the app entirely.
class NotificationRouting {
  const NotificationRouting._();

  static bool shouldAlert({
    required String eventType,
    required UserRole role,
  }) {
    // Managers spectating the staff portal must not be alerted; these are for
    // people on the floor. Mirrors SILENT_ROLES in the web app's
    // StaffNotificationProvider.
    if (role.isCafeManager) return false;

    final channel = NotificationChannel.forEvent(eventType);
    return switch (channel) {
      // Anyone on the floor responds to a customer calling.
      NotificationChannel.urgentService =>
        role == UserRole.waiter || role == UserRole.staff,
      // Food is up: the waiter runs it.
      NotificationChannel.kitchenReady =>
        role == UserRole.waiter || role == UserRole.staff,
      // A new ticket is the kitchen's job.
      NotificationChannel.newOrder =>
        role == UserRole.kitchenStaff || role == UserRole.staff,
      NotificationChannel.general => role.isStaff,
    };
  }
}

/// Decides when an unacknowledged alert should be repeated.
///
/// A single buzz is missed constantly in a loud cafe. The ladder re-alerts on a
/// widening interval, then escalates so someone else is told — mirroring the
/// server's `escalateNotification` flow.
class EscalationLadder {
  const EscalationLadder({
    this.firstRepeat = const Duration(seconds: 30),
    this.secondRepeat = const Duration(seconds: 60),
    this.escalateAfter = const Duration(minutes: 3),
    this.maxRepeats = 3,
  });

  final Duration firstRepeat;
  final Duration secondRepeat;

  /// After this, the alert is escalated to a manager rather than repeated.
  final Duration escalateAfter;

  final int maxRepeats;

  /// How long to wait before the next re-alert, or null when it should stop.
  Duration? nextRepeatAfter(int repeatsSoFar) {
    if (repeatsSoFar >= maxRepeats) return null;
    return switch (repeatsSoFar) {
      0 => firstRepeat,
      1 => secondRepeat,
      _ => secondRepeat * 2,
    };
  }

  /// Whether an alert has gone unanswered long enough to escalate.
  bool shouldEscalate({
    required DateTime createdAt,
    required DateTime now,
    required bool acknowledged,
  }) {
    if (acknowledged) return false;
    return now.difference(createdAt) >= escalateAfter;
  }

  /// Whether a repeat is due right now.
  bool isRepeatDue({
    required DateTime lastAlertedAt,
    required DateTime now,
    required int repeatsSoFar,
  }) {
    final wait = nextRepeatAfter(repeatsSoFar);
    if (wait == null) return false;
    return !now.isBefore(lastAlertedAt.add(wait));
  }
}

/// A device registration for push.
///
/// Sits alongside the existing web-push `PushSubscription`; the server fans out
/// to both so the web app keeps working unchanged.
class FcmRegistration {
  const FcmRegistration({
    required this.token,
    required this.platform,
    this.deviceLabel,
  });

  final String token;

  /// `android` or `ios`.
  final String platform;
  final String? deviceLabel;

  Map<String, dynamic> toJson() => {
        'token': token,
        'platform': platform,
        if (deviceLabel != null) 'device_label': deviceLabel,
      };
}

/// An alert ready to be shown on a device.
class LocalAlert {
  const LocalAlert({
    required this.id,
    required this.channel,
    required this.title,
    required this.body,
    this.orderId,
    this.requiresAcknowledgement = false,
  });

  final String id;
  final NotificationChannel channel;
  final String title;
  final String body;
  final String? orderId;

  /// Urgent alerts must be dismissed deliberately, so they cannot be swiped
  /// away unread during a rush.
  final bool requiresAcknowledgement;

  factory LocalAlert.fromNotification(AppNotification n) {
    final channel = NotificationChannel.forNotification(n);
    return LocalAlert(
      id: n.id,
      channel: channel,
      title: n.title,
      body: n.message,
      orderId: n.orderId,
      requiresAcknowledgement: channel == NotificationChannel.urgentService,
    );
  }
}
