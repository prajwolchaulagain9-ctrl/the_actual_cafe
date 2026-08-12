import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import 'package:swadlink_waiter/providers.dart';
import 'package:swadlink_waiter/screens/login_screen.dart';

/// Widget tests for the redesigned waiter login.
///
/// The app had no widget tests at all, and this screen is the one a waiter
/// touches at the start of every shift. The cases below are the ones that cost
/// real time when they are wrong: a PIN that cannot be corrected, an error that
/// blames the wrong field, and a rejected PIN that has to be backspaced away
/// four times before retrying.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() => SharedPreferences.setMockInitialValues({}));

  Future<void> pumpLogin(WidgetTester tester) async {
    final prefs = await SharedPreferences.getInstance();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
        child: MaterialApp(
          theme: SwadTheme.light(),
          home: const LoginScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> tapDigits(WidgetTester tester, String digits) async {
    for (final digit in digits.split('')) {
      await tester.tap(find.byKey(ValueKey('pin-$digit')));
      await tester.pump();
    }
  }

  /// How many PIN dots are currently filled.
  ///
  /// A filled dot is saffron; an empty one is transparent with a border. Reading
  /// the decoration is the only way to see the PIN length without exposing it.
  int filledDots(WidgetTester tester) {
    final saffron = SwadColors.light.saffron;
    return tester
        .widgetList<AnimatedContainer>(find.byType(AnimatedContainer))
        .where((box) {
          final decoration = box.decoration;
          return decoration is BoxDecoration &&
              decoration.shape == BoxShape.circle &&
              decoration.color == saffron;
        })
        .length;
  }

  group('PIN pad', () {
    testWidgets('renders every key a waiter needs', (tester) async {
      await pumpLogin(tester);
      for (final digit in ['0','1','2','3','4','5','6','7','8','9']) {
        expect(find.byKey(ValueKey('pin-$digit')), findsOneWidget,
            reason: 'digit $digit is missing from the pad');
      }
      expect(find.byKey(const ValueKey('pin-backspace')), findsOneWidget);
    });

    testWidgets('the branded mark and role are shown', (tester) async {
      await pumpLogin(tester);
      expect(find.text('Swad Link'), findsOneWidget);
      expect(find.text('WAITER'), findsOneWidget);
    });

    testWidgets('tapping digits fills the dots one at a time', (tester) async {
      await pumpLogin(tester);
      expect(filledDots(tester), 0);
      await tapDigits(tester, '1');
      expect(filledDots(tester), 1);
      await tapDigits(tester, '2');
      expect(filledDots(tester), 2);
      await tapDigits(tester, '3');
      expect(filledDots(tester), 3);
    });

    testWidgets('backspace corrects a mis-tap', (tester) async {
      await pumpLogin(tester);
      await tapDigits(tester, '12');
      expect(filledDots(tester), 2);
      await tester.tap(find.byKey(const ValueKey('pin-backspace')));
      await tester.pump();
      expect(filledDots(tester), 1);
    });

    testWidgets('backspace on an empty PIN is harmless', (tester) async {
      await pumpLogin(tester);
      await tester.tap(find.byKey(const ValueKey('pin-backspace')));
      await tester.pump();
      expect(filledDots(tester), 0);
    });

    testWidgets('the PIN never renders the digits themselves', (tester) async {
      // A waiter signs in on a phone in a room full of customers.
      await pumpLogin(tester);
      await tapDigits(tester, '7');
      // '7' appears on its own key, but must not appear anywhere else — a second
      // occurrence would mean the entered PIN is on screen.
      expect(find.text('7'), findsOneWidget);
    });
  });

  group('validation', () {
    testWidgets('a missing staff ID is blamed on the staff ID, not the PIN',
        (tester) async {
      await pumpLogin(tester);
      // Four digits triggers submission with no staff ID entered.
      await tapDigits(tester, '1234');
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey('login-error')), findsOneWidget);
      expect(find.textContaining('staff ID'), findsWidgets);
      // And the PIN is cleared: four filled dots under an error about the field
      // above them reads as "the PIN was wrong".
      expect(filledDots(tester), 0);
    });

    testWidgets('typing in the staff ID field clears a stale error',
        (tester) async {
      await pumpLogin(tester);
      await tapDigits(tester, '1234');
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('login-error')), findsOneWidget);

      await tester.enterText(
          find.byKey(const ValueKey('login-staff-id')), 'W-104');
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('login-error')), findsNothing);
    });

    testWidgets('a digit clears a stale error', (tester) async {
      await pumpLogin(tester);
      await tapDigits(tester, '1234');
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('login-error')), findsOneWidget);

      await tapDigits(tester, '1');
      expect(find.byKey(const ValueKey('login-error')), findsNothing);
    });

    testWidgets('the fourth digit submits without a separate button press',
        (tester) async {
      // A waiter signs in dozens of times a week; the saved tap is the point of
      // a fixed-length PIN. Asserted with no staff ID entered so submission
      // stops at validation rather than reaching the network.
      await pumpLogin(tester);
      await tapDigits(tester, '123');
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('login-error')), findsNothing);

      await tapDigits(tester, '4');
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('login-error')), findsOneWidget);
    });
  });

  group('offline', () {
    testWidgets('names the host so a misbuilt handset is diagnosable',
        (tester) async {
      // A phone built against the wrong host fails exactly like a wrong PIN.
      await pumpLogin(tester);
      expect(find.text(swadlinkHost), findsOneWidget);
    });
  });
}
