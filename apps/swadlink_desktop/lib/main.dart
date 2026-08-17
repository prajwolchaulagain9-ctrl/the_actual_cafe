import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import 'providers.dart';
import 'screens/desktop_shell.dart';
import 'screens/login_screen.dart';
import 'screens/pos_screen_wrapper.dart';
import 'screens/printer_config_screen.dart';
import 'screens/shift_summary_screen.dart';

// Re-exported so `import 'package:swadlink_desktop/main.dart'` still reaches the
// printer screen after it moved out of this file.
export 'screens/printer_config_screen.dart' show PrinterConfigScreen;

/// REST base, for display and tests. The authoritative providers are
/// [apiBaseUrlProvider] and [socketOriginProvider] in providers.dart.
String get apiBaseUrl => '$swadlinkHost/api/v1';

/// Socket.io origin. Deliberately NOT the /api/v1 base — socket.io attaches at
/// the root, so handing it the REST base connects to the wrong path and live
/// updates silently never arrive. That bug shipped in the waiter app once.
String get socketOrigin => swadlinkHost;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();

  // The outbox lives beside the app's own data, not in temp: a settled bill
  // waiting to sync must survive a reboot and a disk cleanup.
  final dir = await getApplicationSupportDirectory();
  final dbFile = File(p.join(dir.path, 'swadlink_desktop.sqlite'));

  runApp(
    ProviderScope(
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        databaseFileProvider.overrideWithValue(dbFile),
      ],
      child: const SwadlinkDesktopApp(),
    ),
  );
}

class SwadlinkDesktopApp extends ConsumerStatefulWidget {
  const SwadlinkDesktopApp({super.key});

  @override
  ConsumerState<SwadlinkDesktopApp> createState() => _SwadlinkDesktopAppState();
}

class _SwadlinkDesktopAppState extends ConsumerState<SwadlinkDesktopApp> {
  @override
  void initState() {
    super.initState();
    // Start watching connectivity immediately: a till that boots offline must
    // know it, and one that boots online must drain whatever last night left
    // queued before the first customer of the day.
    ref.read(syncCoordinatorProvider).start();
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'SwadLink Billing',
        theme: SwadTheme.light(),
        darkTheme: SwadTheme.dark(),
        // Always use the warm light palette — ignore system dark mode.
        // The reference palette is a warm light scheme (cream/wheat/terracotta).
        themeMode: ThemeMode.light,
        home: ref.watch(signedInProvider)
            ? const DesktopHome()
            : const LoginScreen(),
      );
}

/// The till's three surfaces: POS, today's shift, printer config.
class DesktopHome extends ConsumerWidget {
  const DesktopHome({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => DesktopShell(
        surfaces: [
          DesktopSurface(
            label: 'Billing',
            icon: Icons.point_of_sale_rounded,
            shortcut: LogicalKeyboardKey.f1,
            builder: (_) => const PosScreenWrapper(),
          ),
          DesktopSurface(
            label: 'Today',
            icon: Icons.insights_rounded,
            shortcut: LogicalKeyboardKey.f2,
            builder: (_) => const ShiftSummaryScreen(),
          ),
          DesktopSurface(
            label: 'Printer',
            icon: Icons.print_rounded,
            shortcut: LogicalKeyboardKey.f3,
            builder: (_) => const PrinterConfigScreen(),
          ),
        ],
        onSignOut: () async {
          await ref.read(apiClientProvider).clearSession();
          ref.read(signedInProvider.notifier).state = false;
        },
      );
}
