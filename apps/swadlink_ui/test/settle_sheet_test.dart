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

  group('khata credit limit', () {
    /// A customer with an explicit limit.
    Customer withLimit(String limit, {String balance = '450.00'}) =>
        Customer.fromJson({
          'id': 'c1',
          'phone': '9800000000',
          'name': 'Ram Bahadur',
          'khata_balance': balance,
          'khata_credit_limit': limit,
        });

    testWidgets('a customer with NO limit configured is never blocked',
        (tester) async {
      // `customer` has no khata_credit_limit key at all, which must parse to
      // null (no limit) rather than zero (no credit). If this ever fails, every
      // cafe's regulars became cash-only the day the column shipped.
      await tester.pumpWidget(host(total: d('99999.00'), cust: customer));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey('settle-khata-over-limit')), findsNothing);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNotNull);
    });

    testWidgets('blocks a charge that would breach the limit', (tester) async {
      // Rs 450 owed + Rs 615 bill = Rs 1065, over a Rs 1000 limit.
      await tester.pumpWidget(host(cust: withLimit('1000.00')));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(
          find.byKey(const ValueKey('settle-khata-over-limit')), findsOneWidget);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNull);
    });

    testWidgets('the refusal tells the cashier how much credit is left',
        (tester) async {
      // "Blocked" is not actionable. "Rs 550 left" tells them whether a
      // part-payment would clear it while the customer is still standing there.
      // Money.format is toStringAsFixed(2) — no thousands separator.
      await tester.pumpWidget(host(cust: withLimit('1000.00')));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(find.textContaining('450.00'), findsWidgets); // owed
      expect(find.textContaining('1000.00'), findsWidgets); // limit
      expect(find.textContaining('550.00'), findsWidgets); // available
    });

    testWidgets('allows a charge that lands exactly on the limit',
        (tester) async {
      // Rs 450 + Rs 550 = Rs 1000 exactly. A limit is a ceiling the customer may
      // reach, not one they must stay under — off-by-one here refuses a bill the
      // server would have accepted.
      await tester
          .pumpWidget(host(total: d('550.00'), cust: withLimit('1000.00')));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey('settle-khata-over-limit')), findsNothing);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNotNull);
    });

    testWidgets('blocks a charge one paisa over the limit', (tester) async {
      await tester
          .pumpWidget(host(total: d('550.01'), cust: withLimit('1000.00')));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(
          find.byKey(const ValueKey('settle-khata-over-limit')), findsOneWidget);
    });

    testWidgets('a limit of zero blocks credit entirely', (tester) async {
      // 0.00 is a real value meaning "no credit for this customer" — distinct
      // from null. A cafe uses it for someone who has defaulted before.
      await tester.pumpWidget(
          host(total: d('10.00'), cust: withLimit('0.00', balance: '0.00')));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(
          find.byKey(const ValueKey('settle-khata-over-limit')), findsOneWidget);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNull);
    });

    testWidgets('shows the running tab when the charge fits', (tester) async {
      // Not a refusal — the cashier just gets to watch the tab fill up.
      // Rs 450 owed + Rs 100 bill = Rs 550 projected, against a Rs 2000 limit.
      await tester
          .pumpWidget(host(total: d('100.00'), cust: withLimit('2000.00')));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(
          find.byKey(const ValueKey('settle-khata-remaining')), findsOneWidget);
      // The projected balance AFTER this bill, not the balance before it — the
      // number the cashier needs is where the tab lands, not where it started.
      expect(find.textContaining('550.00'), findsWidgets);
      expect(find.textContaining('2000.00'), findsWidgets);
      // And it must not be the refusal notice.
      expect(find.byKey(const ValueKey('settle-khata-over-limit')), findsNothing);
    });

    testWidgets('no running-tab notice when no limit is configured',
        (tester) async {
      // Showing "Khata after this bill: Rs 1065.00 of Rs 0.00" would be a lie.
      await tester.pumpWidget(host(cust: customer));
      await tester.tap(find.byKey(const ValueKey('settle-method-khata')));
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey('settle-khata-remaining')), findsNothing);
    });

    testWidgets('a limit never affects non-khata methods', (tester) async {
      // Cash from a customer who is over their khata limit is still just cash.
      await tester.pumpWidget(
          host(cust: withLimit('100.00', balance: '5000.00')));
      await tester.tap(find.byKey(const ValueKey('settle-method-cash')));
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey('settle-khata-over-limit')), findsNothing);
      final btn = tester
          .widget<FilledButton>(find.byKey(const ValueKey('settle-confirm')));
      expect(btn.onPressed, isNotNull);
    });
  });
}
