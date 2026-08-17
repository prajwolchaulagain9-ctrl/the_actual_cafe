import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import 'providers.dart';
import 'router.dart';
import 'sync/connectivity_watcher.dart';
import 'sync/fcm_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Firebase
  // Assuming google-services.json is configured or will be.
  // The task didn't ask to configure Firebase fully, just the FCM setup, 
  // but we can try to initialize it. If no options are passed and it fails,
  // we catch it so it doesn't crash the app in this exercise.
  try {
    await Firebase.initializeApp();
  } catch (e) {
    debugPrint('Firebase init failed (likely missing options): $e');
  }

  // Set up background handler
  FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

  final prefs = await SharedPreferences.getInstance();
  
  final appDir = await getApplicationDocumentsDirectory();
  final dbFile = File(p.join(appDir.path, 'swadlink_waiter.sqlite'));

  final container = ProviderContainer(
    overrides: [
      sharedPreferencesProvider.overrideWithValue(prefs),
      databaseFileProvider.overrideWithValue(dbFile),
    ],
  );



  // Start background sync & connectivity watchers
  container.read(connectivityWatcherProvider).start();
  
  // Initialize FCM
  try {
    await initFcm(container);
  } catch (e) {
    debugPrint('FCM init failed: $e');
  }
  container.listen<bool>(authStateProvider, (_, signedIn) { if (signedIn) registerFcmDevice(container); });

  runApp(
    UncontrolledProviderScope(
      container: container,
      child: const WaiterApp(),
    ),
  );
}

class WaiterApp extends ConsumerWidget {
  const WaiterApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    
    return MaterialApp.router(
      title: 'SwadLink Waiter',
      theme: SwadTheme.light(),
      // This is an operational console; always use the proven light palette so
      // contrast and ticket colours do not change with a handset setting.
      themeMode: ThemeMode.light,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
    );
  }
}
