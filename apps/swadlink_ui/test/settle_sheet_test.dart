import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

void main() {
  Decimal d(String s) => Decimal.parse(s);

  final customer = Customer.fromJson(const {
    'id': 'c1', 'phone': '9800000000', 'name': 'Ram Bahadur',
    'khata_balance': '450.00',
  });

  Widget host({
    Decimal? total,
    bool isOnline = true,
    Customer? cust,
    void Function(PaymentMethod)? onSettle,
  }) =>
      MaterialApp(
        theme: SwadTheme.light(),
        home: Scaffold(
          body: SingleChildScrollView(
            child: SettleSheet(
              total: total ?? d('615.00'),
              isOnline: isOnline,
              customer: cust,
              onSettle: onSettle ?? (_) {},
            ),
          ),
        ),
      );

  group('method selection', () {
    testWidgets('offers all six payment methods', (tester) async {
      // Confirmed with the user: every method works offline, so every method is
      // always offered.
      await tester.pumpWidget(host());
      for (final m in [
        PaymentMethod.cash, PaymentMethod.esewa, PaymentMethod.khalti,
        PaymentMethod.card, PaymentMethod.bank, PaymentMethod.khata,
      ]) {
        expect(find.byKey(ValueKey('settle-method-${m.wire}')), findsOneWidget,
            reason: m.wire);
      }
    });

    testWidgets('shows the amount due prominently', (tester) async {
      await tester.pumpWidget(host());
      expect(find.text('Rs 615.00'), findsOneWidget);
      expect(find.text('Charge 615.00'), findsOneWidget);
    });

    testWidgets('confirm is disabled until a method is chosen', (tester) async {
      await tester.pumpWidget(host());
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNull);
    });

    testWidgets('choosing cash enables confirm and reports it', (tester) async {
      PaymentMethod? chosen;
      await tester.pumpWidget(host(onSettle: (m) => chosen = m));
      await tester.tap(find.byKey(const ValueKey('settle-method-cash')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('settle-confirm')));
      await tester.pumpAndSettle();
      expect(chosen, PaymentMethod.cash);
    });

    testWidgets('every method can actually be charged', (tester) async {
      for (final m in [
        PaymentMethod.cash, PaymentMethod.esewa, PaymentMethod.khalti,
        PaymentMethod.card, PaymentMethod.bank,
      ]) {
        PaymentMethod? chosen;
        await tester.pumpWidget(host(onSettle: (v) => chosen = v));
        await tester.tap(find.byKey(ValueKey('settle-method-${m.wire}')));
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const ValueKey('settle-confirm')));
        await tester.pumpAndSettle();
        expect(chosen, m, reason: m.wire);
      }
    });
  });

  group('offline behaviour', () {
    testWidgets('offline cash carries no warning', (tester) async {
      await tester.pumpWidget(host(isOnline: false));
      await tester.tap(find.byKey(const ValueKey('settle-method-cash')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('settle-offline-warning')), findsNothing);
    });

    testWidgets('offline wallets carry no warning', (tester) async {
      // The backend calls no gateway, so there is nothing to confirm.
      await tester.pumpWidget(host(isOnline: false));
      await tester.tap(find.byKey(const ValueKey('settle-method-esewa')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('settle-offline-warning')), findsNothing);
    });

    testWidgets('offline khata warns that the balance may be stale',
        (tester) async {
      // The charge records correctly; the balance at the till may not be
      // current. Warn, do not block.
      await tester.pumpWidget(host(isOnline: false, cust: customer));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('settle-offline-warning')), findsOneWidget);
      expect(find.textContaining('out of date'), findsOneWidget);
    });

    testWidgets('the khata warning does not block the charge', (tester) async {
      PaymentMethod? chosen;
      await tester.pumpWidget(
          host(isOnline: false, cust: customer, onSettle: (m) => chosen = m));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('settle-confirm')));
      await tester.pumpAndSettle();
      expect(chosen, PaymentMethod.khata);
    });

    testWidgets('online khata shows no warning', (tester) async {
      await tester.pumpWidget(host(isOnline: true, cust: customer));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('settle-offline-warning')), findsNothing);
    });
  });

  group('khata requires a customer', () {
    testWidgets('blocks and explains when no customer is selected',
        (tester) async {
      // Mirrors the server's KHATA_CUSTOMER_REQUIRED guard. Better to say so
      // here than to let the cashier hand over food and then get a 400.
      await tester.pumpWidget(host());
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey('settle-khata-blocked')), findsOneWidget);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNull);
    });

    testWidgets('allows khata once a customer is selected', (tester) async {
      await tester.pumpWidget(host(cust: customer));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('settle-khata-blocked')), findsNothing);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNotNull);
    });

    testWidgets('other methods work without a customer', (tester) async {
      await tester.pumpWidget(host());
      await tester.tap(find.byKey(const ValueKey('settle-method-cash')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('settle-khata-blocked')), findsNothing);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNotNull);
    });

    testWidgets('shows the customer name when one is selected', (tester) async {
      await tester.pumpWidget(host(cust: customer));
      expect(find.text('Ram Bahadur'), findsOneWidget);
    });
  });
}
