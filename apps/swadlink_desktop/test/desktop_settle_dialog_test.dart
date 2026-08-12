import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_desktop/screens/pos/desktop_settle_dialog.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// Tests for the till's settle dialog.
///
/// Two things are under test here. The khata guards are ported from the shared
/// sheet and must behave identically — they mirror server-side refusals, and a
/// softened guard means a cashier hands over food for a payment the server will
/// reject. The cash arithmetic is new, and it is arithmetic a cashier performs
/// with a customer's money in their hand.
void main() {
  Decimal d(String s) => Decimal.parse(s);

  Customer customer({
    String name = 'Ramesh',
    String balance = '0',
    String? limit,
  }) =>
      Customer.fromJson({
        'id': 'cu1',
        'phone': '9800000000',
        'name': name,
        'loyalty_points': 0,
        'khata_balance': balance,
        'total_visits': 3,
        'total_spent': '2000',
        'khata_credit_limit': ?limit,
      });

  ({Widget widget, List<PaymentMethod> settled}) host({
    String total = '450.00',
    bool isOnline = true,
    Customer? cust,
    String? tableName,
    bool busy = false,
  }) {
    final settled = <PaymentMethod>[];
    return (
      settled: settled,
      widget: MaterialApp(
        theme: SwadTheme.light(),
        home: Scaffold(
          body: DesktopSettleDialog(
            total: d(total),
            isOnline: isOnline,
            customer: cust,
            tableName: tableName,
            busy: busy,
            onSettle: settled.add,
          ),
        ),
      ),
    );
  }

  Future<void> pick(WidgetTester tester, PaymentMethod method) async {
    await tester.tap(find.byKey(ValueKey('settle-method-${method.wire}')));
    await tester.pumpAndSettle();
  }

  /// The change figure as rendered, or null when the panel is not showing one.
  String? changeText(WidgetTester tester) {
    final finder = find.byKey(const ValueKey('settle-change'));
    if (finder.evaluate().isEmpty) return null;
    return tester.widget<Text>(finder).data;
  }

  bool confirmEnabled(WidgetTester tester) =>
      tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')))
          .onPressed !=
      null;

  group('method selection', () {
    testWidgets('offers all six payment methods', (tester) async {
      await tester.pumpWidget(host().widget);
      for (final (method, _, _, _) in DesktopSettleDialog.methods) {
        expect(find.byKey(ValueKey('settle-method-${method.wire}')),
            findsOneWidget);
      }
      expect(DesktopSettleDialog.methods.length, 6);
    });

    testWidgets('shows the amount due prominently', (tester) async {
      await tester.pumpWidget(host(total: '1250.50').widget);
      expect(find.text('1250.50'), findsOneWidget);
    });

    testWidgets('names the table and customer on the bill', (tester) async {
      await tester.pumpWidget(
          host(tableName: 'Table 7', cust: customer()).widget);
      expect(find.text('Table 7 · Ramesh'), findsOneWidget);
    });

    testWidgets('confirm is disabled until a method is chosen', (tester) async {
      await tester.pumpWidget(host().widget);
      expect(confirmEnabled(tester), isFalse);
    });

    testWidgets('choosing cash enables confirm and reports it', (tester) async {
      final h = host();
      await tester.pumpWidget(h.widget);
      await pick(tester, PaymentMethod.cash);
      expect(confirmEnabled(tester), isTrue);
      await tester.tap(find.byKey(const ValueKey('settle-confirm')));
      await tester.pumpAndSettle();
      expect(h.settled, [PaymentMethod.cash]);
    });

    testWidgets('every method can actually be charged', (tester) async {
      for (final (method, _, _, _) in DesktopSettleDialog.methods) {
        // Khata needs a customer, so give one with plenty of headroom.
        final h = host(cust: customer(limit: '100000'));
        await tester.pumpWidget(h.widget);
        await pick(tester, method);
        await tester.tap(find.byKey(const ValueKey('settle-confirm')));
        await tester.pumpAndSettle();
        expect(h.settled, [method], reason: '${method.wire} could not settle');
      }
    });

    testWidgets('busy blocks the charge so a double-tap cannot double-settle',
        (tester) async {
      final h = host(busy: true);
      await tester.pumpWidget(h.widget);
      // pump, not pumpAndSettle: the confirm button is showing a spinner, which
      // never settles.
      await tester.tap(find.byKey(const ValueKey('settle-method-cash')));
      await tester.pump();
      // No method can even be selected while a settlement is in flight.
      expect(confirmEnabled(tester), isFalse);
      expect(h.settled, isEmpty);
    });
  });

  group('keyboard operation', () {
    testWidgets('a digit selects its method', (tester) async {
      final h = host();
      await tester.pumpWidget(h.widget);
      // '2' is eSewa, per DesktopSettleDialog.methods.
      await tester.sendKeyEvent(LogicalKeyboardKey.digit2);
      await tester.pumpAndSettle();
      expect(confirmEnabled(tester), isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(h.settled, [PaymentMethod.esewa]);
    });

    testWidgets('Enter alone does nothing before a method is chosen',
        (tester) async {
      // Otherwise a stray Enter from the previous screen would settle a bill.
      final h = host();
      await tester.pumpWidget(h.widget);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(h.settled, isEmpty);
    });

    testWidgets('Enter cannot bypass the khata guards', (tester) async {
      final h = host(cust: null);
      await tester.pumpWidget(h.widget);
      await tester.sendKeyEvent(LogicalKeyboardKey.digit6); // khata
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(h.settled, isEmpty);
      expect(find.byKey(const ValueKey('settle-khata-blocked')), findsOneWidget);
    });
  });

  group('cash tendered and change', () {
    testWidgets('the cash panel appears only for cash', (tester) async {
      await tester.pumpWidget(host().widget);
      expect(find.byKey(const ValueKey('settle-tendered')), findsNothing);
      await pick(tester, PaymentMethod.cash);
      expect(find.byKey(const ValueKey('settle-tendered')), findsOneWidget);
      // Switching away puts it away again — a card sale has no change to give.
      await pick(tester, PaymentMethod.card);
      expect(find.byKey(const ValueKey('settle-tendered')), findsNothing);
    });

    testWidgets('change is computed from what the customer handed over',
        (tester) async {
      await tester.pumpWidget(host(total: '450.00').widget);
      await pick(tester, PaymentMethod.cash);
      await tester.enterText(
          find.byKey(const ValueKey('settle-tendered')), '500');
      await tester.pumpAndSettle();
      expect(changeText(tester), '50.00');
    });

    testWidgets('change is exact to the paisa', (tester) async {
      // The whole point of the Decimal money layer: 1000 - 333.33 must not
      // arrive as 666.6700000000001.
      await tester.pumpWidget(host(total: '333.33').widget);
      await pick(tester, PaymentMethod.cash);
      await tester.enterText(
          find.byKey(const ValueKey('settle-tendered')), '1000');
      await tester.pumpAndSettle();
      expect(changeText(tester), '666.67');
    });

    testWidgets('exact money shows zero change, not a dash', (tester) async {
      await tester.pumpWidget(host(total: '450.00').widget);
      await pick(tester, PaymentMethod.cash);
      await tester.enterText(
          find.byKey(const ValueKey('settle-tendered')), '450');
      await tester.pumpAndSettle();
      expect(changeText(tester), '0.00');
    });

    testWidgets('no figure is invented before anything is typed',
        (tester) async {
      await tester.pumpWidget(host().widget);
      await pick(tester, PaymentMethod.cash);
      expect(changeText(tester), '—');
    });

    testWidgets('a short payment reads as money still owed, not as negative change',
        (tester) async {
      await tester.pumpWidget(host(total: '450.00').widget);
      await pick(tester, PaymentMethod.cash);
      await tester.enterText(
          find.byKey(const ValueKey('settle-tendered')), '400');
      await tester.pumpAndSettle();
      // A cashier must never read "-50.00" and hand back 50 rupees.
      expect(changeText(tester), '50.00');
      expect(find.text('STILL OWED'), findsOneWidget);
      expect(find.text('CHANGE'), findsNothing);
    });

    testWidgets('a short payment warns but never blocks the charge',
        (tester) async {
      // The till must not argue with the person holding the money — a partial
      // payment is a real situation.
      final h = host(total: '450.00');
      await tester.pumpWidget(h.widget);
      await pick(tester, PaymentMethod.cash);
      await tester.enterText(
          find.byKey(const ValueKey('settle-tendered')), '400');
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('settle-short-payment')), findsOneWidget);
      expect(confirmEnabled(tester), isTrue);
      // The notice pushes the button below a 600px-tall test viewport; the
      // dialog scrolls, which is what a short window does on a real till too.
      await tester.ensureVisible(find.byKey(const ValueKey('settle-confirm')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('settle-confirm')));
      await tester.pumpAndSettle();
      expect(h.settled, [PaymentMethod.cash]);
    });

    testWidgets('the Exact button fills in the bill total', (tester) async {
      await tester.pumpWidget(host(total: '287.50').widget);
      await pick(tester, PaymentMethod.cash);
      await tester.tap(find.text('Exact'));
      await tester.pumpAndSettle();
      expect(changeText(tester), '0.00');
    });

    testWidgets('quick-tender offers only notes that cover the bill',
        (tester) async {
      // Offering "Rs 100" on a Rs 450 bill is offering a short payment.
      await tester.pumpWidget(host(total: '450.00').widget);
      await pick(tester, PaymentMethod.cash);
      expect(find.text('50'), findsNothing);
      expect(find.text('100'), findsNothing);
      expect(find.text('500'), findsOneWidget);
      expect(find.text('1000'), findsOneWidget);
    });

    testWidgets('a quick-tender note computes its own change', (tester) async {
      await tester.pumpWidget(host(total: '450.00').widget);
      await pick(tester, PaymentMethod.cash);
      await tester.tap(find.text('1000'));
      await tester.pumpAndSettle();
      expect(changeText(tester), '550.00');
    });

    testWidgets('junk typed into the field does not fabricate a change figure',
        (tester) async {
      await tester.pumpWidget(host(total: '450.00').widget);
      await pick(tester, PaymentMethod.cash);
      // The formatter strips letters; a lone '.' is still unparseable.
      await tester.enterText(
          find.byKey(const ValueKey('settle-tendered')), '.');
      await tester.pumpAndSettle();
      expect(changeText(tester), '—');
      // And it must not be mistaken for a short payment either.
      expect(find.byKey(const ValueKey('settle-short-payment')), findsNothing);
    });
  });

  group('offline behaviour', () {
    testWidgets('offline cash carries no warning', (tester) async {
      await tester.pumpWidget(host(isOnline: false).widget);
      await pick(tester, PaymentMethod.cash);
      expect(find.byKey(const ValueKey('settle-offline-warning')), findsNothing);
    });

    testWidgets('offline wallets carry no warning', (tester) async {
      // The customer completes an eSewa payment on their own phone; the till
      // being offline is irrelevant to that.
      await tester.pumpWidget(host(isOnline: false).widget);
      await pick(tester, PaymentMethod.esewa);
      expect(find.byKey(const ValueKey('settle-offline-warning')), findsNothing);
    });

    testWidgets('offline khata warns that the balance may be stale',
        (tester) async {
      await tester.pumpWidget(
          host(isOnline: false, cust: customer()).widget);
      await pick(tester, PaymentMethod.khata);
      expect(
          find.byKey(const ValueKey('settle-offline-warning')), findsOneWidget);
    });

    testWidgets('the khata warning does not block the charge', (tester) async {
      final h = host(isOnline: false, cust: customer());
      await tester.pumpWidget(h.widget);
      await pick(tester, PaymentMethod.khata);
      await tester.tap(find.byKey(const ValueKey('settle-confirm')));
      await tester.pumpAndSettle();
      expect(h.settled, [PaymentMethod.khata]);
    });

    testWidgets('online khata shows no warning', (tester) async {
      await tester.pumpWidget(host(cust: customer()).widget);
      await pick(tester, PaymentMethod.khata);
      expect(find.byKey(const ValueKey('settle-offline-warning')), findsNothing);
    });
  });

  group('khata requires a customer', () {
    testWidgets('blocks and explains when no customer is selected',
        (tester) async {
      final h = host();
      await tester.pumpWidget(h.widget);
      await pick(tester, PaymentMethod.khata);
      expect(find.byKey(const ValueKey('settle-khata-blocked')), findsOneWidget);
      expect(confirmEnabled(tester), isFalse);
      expect(h.settled, isEmpty);
    });

    testWidgets('allows khata once a customer is selected', (tester) async {
      await tester.pumpWidget(host(cust: customer()).widget);
      await pick(tester, PaymentMethod.khata);
      expect(find.byKey(const ValueKey('settle-khata-blocked')), findsNothing);
      expect(confirmEnabled(tester), isTrue);
    });

    testWidgets('other methods work without a customer', (tester) async {
      await tester.pumpWidget(host().widget);
      await pick(tester, PaymentMethod.cash);
      expect(confirmEnabled(tester), isTrue);
    });
  });

  group('khata credit limit', () {
    testWidgets('a customer with NO limit configured is never blocked',
        (tester) async {
      // NULL means "no limit", not "no credit" — the distinction the migration
      // exists for.
      await tester.pumpWidget(
          host(total: '100000', cust: customer(balance: '50000')).widget);
      await pick(tester, PaymentMethod.khata);
      expect(
          find.byKey(const ValueKey('settle-khata-over-limit')), findsNothing);
      expect(confirmEnabled(tester), isTrue);
    });

    testWidgets('blocks a charge that would breach the limit', (tester) async {
      await tester.pumpWidget(host(
        total: '600',
        cust: customer(balance: '500', limit: '1000'),
      ).widget);
      await pick(tester, PaymentMethod.khata);
      expect(find.byKey(const ValueKey('settle-khata-over-limit')),
          findsOneWidget);
      expect(confirmEnabled(tester), isFalse);
    });

    testWidgets('the refusal tells the cashier how much credit is left',
        (tester) async {
      await tester.pumpWidget(host(
        total: '600',
        cust: customer(balance: '500', limit: '1000'),
      ).widget);
      await pick(tester, PaymentMethod.khata);
      // The remaining figure is what tells them whether a part-payment clears it.
      expect(find.textContaining('Only 500.00 left'), findsOneWidget);
    });

    testWidgets('allows a charge that lands exactly on the limit',
        (tester) async {
      await tester.pumpWidget(host(
        total: '500',
        cust: customer(balance: '500', limit: '1000'),
      ).widget);
      await pick(tester, PaymentMethod.khata);
      expect(
          find.byKey(const ValueKey('settle-khata-over-limit')), findsNothing);
      expect(confirmEnabled(tester), isTrue);
    });

    testWidgets('blocks a charge one paisa over the limit', (tester) async {
      await tester.pumpWidget(host(
        total: '500.01',
        cust: customer(balance: '500', limit: '1000'),
      ).widget);
      await pick(tester, PaymentMethod.khata);
      expect(find.byKey(const ValueKey('settle-khata-over-limit')),
          findsOneWidget);
    });

    testWidgets('a limit of zero blocks credit entirely', (tester) async {
      // 0.00 means "no credit allowed", as distinct from NULL.
      await tester.pumpWidget(host(
        total: '10',
        cust: customer(balance: '0', limit: '0'),
      ).widget);
      await pick(tester, PaymentMethod.khata);
      expect(find.byKey(const ValueKey('settle-khata-over-limit')),
          findsOneWidget);
      expect(find.textContaining('No credit left'), findsOneWidget);
    });

    testWidgets('shows the running tab when the charge fits', (tester) async {
      await tester.pumpWidget(host(
        total: '200',
        cust: customer(balance: '300', limit: '1000'),
      ).widget);
      await pick(tester, PaymentMethod.khata);
      expect(find.byKey(const ValueKey('settle-khata-remaining')),
          findsOneWidget);
      expect(find.textContaining('500.00 of 1000.00'), findsOneWidget);
    });

    testWidgets('no running-tab notice when no limit is configured',
        (tester) async {
      await tester.pumpWidget(host(cust: customer(balance: '300')).widget);
      await pick(tester, PaymentMethod.khata);
      expect(
          find.byKey(const ValueKey('settle-khata-remaining')), findsNothing);
    });

    testWidgets('a limit never affects non-khata methods', (tester) async {
      await tester.pumpWidget(host(
        total: '99999',
        cust: customer(balance: '900', limit: '1000'),
      ).widget);
      await pick(tester, PaymentMethod.cash);
      expect(
          find.byKey(const ValueKey('settle-khata-over-limit')), findsNothing);
      expect(confirmEnabled(tester), isTrue);
    });
  });
}
