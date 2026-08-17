import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import 'package:swadlink_waiter/providers.dart';
import 'package:swadlink_waiter/screens/login_screen.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Future<void> pumpLogin(WidgetTester tester, {Map<String, Object> prefs = const {}}) async {
    SharedPreferences.setMockInitialValues(prefs);
    final sharedPreferences = await SharedPreferences.getInstance();
    await tester.pumpWidget(ProviderScope(
      overrides: [sharedPreferencesProvider.overrideWithValue(sharedPreferences)],
      child: MaterialApp(theme: SwadTheme.light(), home: const LoginScreen()),
    ));
    await tester.pumpAndSettle();
  }

  testWidgets('starts with cafe-code setup before credentials', (tester) async {
    await pumpLogin(tester);
    expect(find.text('Connect to your café'), findsOneWidget);
    expect(find.byKey(const ValueKey('cafe-code')), findsOneWidget);
    expect(find.byKey(const ValueKey('login-staff-id')), findsNothing);
    expect(find.text('Continue'), findsOneWidget);
  });

  testWidgets('shows SwadLink Waiter branding', (tester) async {
    await pumpLogin(tester);
    expect(find.text('Swad Link'), findsOneWidget);
    expect(find.text('WAITER'), findsOneWidget);
  });

  testWidgets('restores the remembered cafe code', (tester) async {
    await pumpLogin(tester, prefs: {'selectedCafeCode': 'thamel-roastery'});
    final field = tester.widget<TextField>(find.byKey(const ValueKey('cafe-code')));
    expect(field.controller?.text, 'thamel-roastery');
  });

  testWidgets('cafe code uses a visible label and mobile-sized action', (tester) async {
    await pumpLogin(tester);
    expect(find.text('Café code'), findsOneWidget);
    final button = tester.getSize(find.widgetWithText(FilledButton, 'Continue'));
    expect(button.height, greaterThanOrEqualTo(48));
  });
}
