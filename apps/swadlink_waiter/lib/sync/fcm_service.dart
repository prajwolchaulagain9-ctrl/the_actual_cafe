import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final flutterLocalNotificationsPlugin = FlutterLocalNotificationsPlugin();

Future<void> initFcm(ProviderContainer container) async {
  // Initialize local notifications
  const AndroidInitializationSettings initializationSettingsAndroid =
      AndroidInitializationSettings('@mipmap/ic_launcher');
  const InitializationSettings initializationSettings = InitializationSettings(
    android: initializationSettingsAndroid,
  );
  await flutterLocalNotificationsPlugin.initialize(initializationSettings);

  // Define channels
  final List<AndroidNotificationChannel> androidChannels = [
    _buildAndroidChannel(NotificationChannel.urgentService),
    _buildAndroidChannel(NotificationChannel.kitchenReady),
    _buildAndroidChannel(NotificationChannel.newOrder),
    _buildAndroidChannel(NotificationChannel.general),
  ];

  final plugin = flutterLocalNotificationsPlugin.resolvePlatformSpecificImplementation<
      AndroidFlutterLocalNotificationsPlugin>();
  
  if (plugin != null) {
    for (final ch in androidChannels) {
      await plugin.createNotificationChannel(ch);
    }
  }

  // Request permissions
  await FirebaseMessaging.instance.requestPermission();

  // Foreground messages
  FirebaseMessaging.onMessage.listen((RemoteMessage message) {
    _showNotification(message);
  });

  // Background messages are handled by top-level function _firebaseMessagingBackgroundHandler
}

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  // If you're going to use other Firebase services in the background, such as Firestore,
  // make sure you call `initializeApp` before using other Firebase services.
  _showNotification(message);
}

AndroidNotificationChannel _buildAndroidChannel(NotificationChannel channel) {
  return AndroidNotificationChannel(
    channel.id,
    channel.name,
    description: channel.description,
    importance: _mapImportance(channel.importance),
    playSound: channel.sound != null,
    sound: channel.sound != null ? RawResourceAndroidNotificationSound(channel.sound) : null,
    enableVibration: channel.vibrate,
    // urgent_service exists to reach a waiter who has silenced their phone.
    // Dropping this makes the loudest channel behave like the quietest one.
    // NOTE: Android only honours this if the user grants the app DND access
    // (ACCESS_NOTIFICATION_POLICY); without it the flag is ignored silently.
    audioAttributesUsage: channel.bypassDnd
        ? AudioAttributesUsage.alarm
        : AudioAttributesUsage.notification,
  );
}

Importance _mapImportance(ChannelImportance imp) {
  switch (imp) {
    case ChannelImportance.min: return Importance.min;
    case ChannelImportance.low: return Importance.low;
    case ChannelImportance.defaultImportance: return Importance.defaultImportance;
    case ChannelImportance.high: return Importance.high;
    case ChannelImportance.max: return Importance.max;
  }
}

void _showNotification(RemoteMessage message) {
  final data = message.data;
  final eventType = data['event_type'] as String? ?? 'general';
  final channel = NotificationChannel.forEvent(eventType);

  // Fall back to the data payload. A data-only message (no `notification`
  // block) is exactly what the backend sends when it wants the client to
  // decide presentation — bailing out here would silently drop every
  // call-waiter alert delivered that way.
  final notification = message.notification;
  final title = notification?.title ?? data['title'] as String? ?? channel.name;
  final body = notification?.body ?? data['message'] as String? ?? '';
  if (title.isEmpty && body.isEmpty) return;

  flutterLocalNotificationsPlugin.show(
    message.messageId?.hashCode ?? DateTime.now().microsecondsSinceEpoch.hashCode,
    title,
    body,
    NotificationDetails(
      android: AndroidNotificationDetails(
        channel.id,
        channel.name,
        channelDescription: channel.description,
        icon: '@mipmap/ic_launcher',
        importance: _mapImportance(channel.importance),
        priority: channel.bypassDnd ? Priority.max : Priority.defaultPriority,
        playSound: channel.sound != null,
        sound: channel.sound != null
            ? RawResourceAndroidNotificationSound(channel.sound)
            : null,
        enableVibration: channel.vibrate,
        // A customer waiting at a table warrants a heads-up notification even
        // when the waiter is on another screen.
        fullScreenIntent: channel.bypassDnd,
        category: channel.bypassDnd ? AndroidNotificationCategory.call : null,
      ),
    ),
  );
}
