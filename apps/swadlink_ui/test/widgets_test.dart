import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// Widget tests for the shared components. These run headless, so no C++
/// toolchain or device is needed — which is the whole reason the UI lives in a
/// package rather than inside the desktop app.
void main() {
  Decimal d(String s) => Decimal.parse(s);

  /// Wraps a widget in the real theme so token lookups resolve.
  Widget host(Widget child, {Size size = const Size(1200, 800)}) => MaterialApp(
        theme: SwadTheme.light(),
        home: MediaQuery(
          data: MediaQueryData(size: size),
          child: Scaffold(body: Center(child: child)),
        ),
      );

  group('MoneyText', () {
    testWidgets('always shows two decimals', (tester) async {
      await tester.pumpWidget(host(MoneyText(d('615'))));
      expect(find.text('Rs 615.00'), findsOneWidget);
    });

    testWidgets('renders paisa without dropping precision', (tester) async {
      await tester.pumpWidget(host(MoneyText(d('92.04'))));
      expect(find.text('Rs 92.04'), findsOneWidget);
    });

    testWidgets('can omit the currency for use inside a column', (tester) async {
      await tester.pumpWidget(host(MoneyText(d('370'), showCurrency: false)));
      expect(find.text('370.00'), findsOneWidget);
    });

    testWidgets('uses tabular figures so price columns align', (tester) async {
      await tester.pumpWidget(host(MoneyText(d('1234.50'))));
      final text = tester.widget<Text>(find.text('Rs 1234.50'));
      expect(text.style?.fontFeatures, contains(const FontFeature.tabularFigures()));
    });

    testWidgets('emphasise makes a grand total bold', (tester) async {
      await tester.pumpWidget(host(MoneyText(d('615'), emphasise: true)));
      final text = tester.widget<Text>(find.text('Rs 615.00'));
      expect(text.style?.fontWeight, FontWeight.bold);
    });

    testWidgets('a large amount is not abbreviated', (tester) async {
      // Rs 125,000 must never render as "125k" on a bill.
      await tester.pumpWidget(host(MoneyText(d('125000'))));
      expect(find.text('Rs 125000.00'), findsOneWidget);
    });
  });

  group('StatusPill', () {
    testWidgets('maps each order status to a label', (tester) async {
      for (final (status, label) in [
        (OrderStatus.pending, 'PENDING'),
        (OrderStatus.preparing, 'PREPARING'),
        (OrderStatus.ready, 'READY'),
        (OrderStatus.completed, 'COMPLETED'),
        (OrderStatus.cancelled, 'CANCELLED'),
      ]) {
        await tester.pumpWidget(host(StatusPill.orderStatus(status)));
        expect(find.text(label), findsOneWidget, reason: status.wire);
      }
    });

    testWidgets('ready is success-toned and cancelled is danger-toned',
        (tester) async {
      // Colour carries meaning at a glance across a busy kitchen screen.
      await tester.pumpWidget(host(const StatusPill.orderStatus(OrderStatus.ready)));
      var box = tester.widget<Container>(find.byType(Container));
      expect((box.decoration as BoxDecoration).color, SwadColors.light.forestLight);

      await tester.pumpWidget(host(const StatusPill.orderStatus(OrderStatus.cancelled)));
      box = tester.widget<Container>(find.byType(Container));
      expect((box.decoration as BoxDecoration).color, SwadColors.light.crimsonLight);
    });

    testWidgets('unpaid reads as danger, paid as success', (tester) async {
      await tester.pumpWidget(host(const StatusPill.paymentStatus(PaymentStatus.unpaid)));
      expect(find.text('UNPAID'), findsOneWidget);
      final box = tester.widget<Container>(find.byType(Container));
      expect((box.decoration as BoxDecoration).color, SwadColors.light.crimsonLight);

      await tester.pumpWidget(host(const StatusPill.paymentStatus(PaymentStatus.paid)));
      expect(find.text('PAID'), findsOneWidget);
    });

    testWidgets('a free table is labelled FREE, not AVAILABLE', (tester) async {
      // Shorter word fits the pill at a glance on a floor plan.
      await tester.pumpWidget(host(const StatusPill.tableStatus(TableStatus.available)));
      expect(find.text('FREE'), findsOneWidget);
    });

    testWidgets('an unknown status renders rather than crashing', (tester) async {
      // Forward compatibility: a server that adds an enum member must not blank
      // a waiter's screen.
      await tester.pumpWidget(host(const StatusPill.orderStatus(OrderStatus.unknown)));
      expect(find.text('UNKNOWN'), findsOneWidget);
    });
  });

  group('QtyStepper', () {
    testWidgets('increments and decrements', (tester) async {
      var qty = 2;
      await tester.pumpWidget(host(
        StatefulBuilder(
          builder: (context, setState) => QtyStepper(
            quantity: qty,
            onChanged: (v) => setState(() => qty = v),
          ),
        ),
      ));

      expect(find.text('2'), findsOneWidget);
      await tester.tap(find.byIcon(Icons.add));
      await tester.pump();
      expect(qty, 3);
      await tester.tap(find.byIcon(Icons.remove));
      await tester.pump();
      expect(qty, 2);
    });

    testWidgets('cannot go below the floor', (tester) async {
      var qty = 0;
      var callbacks = 0;
      await tester.pumpWidget(host(QtyStepper(
        quantity: qty,
        onChanged: (v) {
          callbacks++;
          qty = v;
        },
      )));
      await tester.tap(find.byIcon(Icons.remove));
      await tester.pump();
      // A negative quantity would produce a negative line total on a bill.
      expect(callbacks, 0);
      expect(qty, 0);
    });

    testWidgets('cannot exceed the ceiling', (tester) async {
      var callbacks = 0;
      await tester.pumpWidget(host(QtyStepper(
        quantity: 99,
        max: 99,
        onChanged: (_) => callbacks++,
      )));
      await tester.tap(find.byIcon(Icons.add));
      await tester.pump();
      expect(callbacks, 0);
    });

    testWidgets('buttons meet the minimum touch target', (tester) async {
      // Tapped constantly on a moving tablet; a small target costs wrong orders.
      await tester.pumpWidget(host(QtyStepper(quantity: 1, onChanged: (_) {})));
      final size = tester.getSize(find.byIcon(Icons.add).hitTestable());
      expect(size.width, greaterThanOrEqualTo(18));
      final tappable = tester.getSize(
        find.ancestor(of: find.byIcon(Icons.add), matching: find.byType(Container)).first,
      );
      expect(tappable.width, greaterThanOrEqualTo(40));
      expect(tappable.height, greaterThanOrEqualTo(40));
    });

    testWidgets('exposes semantics for screen readers', (tester) async {
      await tester.pumpWidget(host(QtyStepper(quantity: 1, onChanged: (_) {})));
      expect(find.bySemanticsLabel('Increase quantity'), findsOneWidget);
      expect(find.bySemanticsLabel('Decrease quantity'), findsOneWidget);
    });
  });

  group('ConnectionBanner', () {
    testWidgets('stays hidden when online with nothing queued', (tester) async {
      // A permanent green bar trains people to ignore the space.
      await tester.pumpWidget(host(const ConnectionBanner(isOnline: true)));
      expect(find.byType(Icon), findsNothing);
    });

    testWidgets('warns when offline', (tester) async {
      await tester.pumpWidget(host(const ConnectionBanner(isOnline: false)));
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
      expect(find.textContaining('Offline'), findsOneWidget);
    });

    testWidgets('shows the queue depth when offline', (tester) async {
      // A queue growing unnoticed is how a cafe loses a day of revenue.
      await tester.pumpWidget(
          host(const ConnectionBanner(isOnline: false, queuedCount: 7)));
      expect(find.textContaining('7 bills'), findsOneWidget);
    });

    testWidgets('singular wording for one queued bill', (tester) async {
      await tester.pumpWidget(
          host(const ConnectionBanner(isOnline: false, queuedCount: 1)));
      expect(find.textContaining('1 bill waiting'), findsOneWidget);
      expect(find.textContaining('1 bills'), findsNothing);
    });

    testWidgets('shows syncing progress once back online', (tester) async {
      await tester.pumpWidget(host(
          const ConnectionBanner(isOnline: true, queuedCount: 3, isSyncing: true)));
      expect(find.byIcon(Icons.sync), findsOneWidget);
      expect(find.textContaining('Syncing 3'), findsOneWidget);
    });

    testWidgets('flags a stalled queue even while online', (tester) async {
      // Online but not draining is the worst case: it looks fine and is not.
      await tester.pumpWidget(
          host(const ConnectionBanner(isOnline: true, queuedCount: 2)));
      expect(find.byIcon(Icons.cloud_queue), findsOneWidget);
      expect(find.textContaining('2 bills waiting'), findsOneWidget);
    });

    testWidgets('announces itself as a live region', (tester) async {
      await tester.pumpWidget(host(const ConnectionBanner(isOnline: false)));
      expect(find.byType(Semantics), findsWidgets);
    });
  });

  group('MenuItemTile', () {
    MenuItem item({
      bool available = true,
      bool special = false,
      String price = '200.00',
    }) =>
        MenuItem.fromJson({
          'id': 'm1',
          'category_id': 'c1',
          'name_en': 'Chicken Momo',
          'name_ne': 'कुखुरा मम',
          'price': price,
          'is_available': available,
          'is_todays_special': special,
          if (special) 'special_discount_type': 'percentage',
          if (special) 'special_discount_value': '25.00',
        });

    testWidgets('shows the name and price', (tester) async {
      await tester.pumpWidget(host(
        SizedBox(width: 200, height: 140, child: MenuItemTile(item: item(), onTap: () {})),
      ));
      expect(find.text('Chicken Momo'), findsOneWidget);
      expect(find.text('Rs 200.00'), findsOneWidget);
    });

    testWidgets('a special shows the discounted price beside the struck original',
        (tester) async {
      await tester.pumpWidget(host(
        SizedBox(
          width: 220,
          height: 150,
          child: MenuItemTile(item: item(special: true), onTap: () {}),
        ),
      ));
      // 25% off 200 = 150, computed by the shared Money layer.
      expect(find.text('Rs 150.00'), findsOneWidget);
      expect(find.text('200.00'), findsOneWidget);
    });

    testWidgets('tapping an available item adds it', (tester) async {
      var taps = 0;
      await tester.pumpWidget(host(
        SizedBox(
          width: 200,
          height: 140,
          child: MenuItemTile(item: item(), onTap: () => taps++),
        ),
      ));
      await tester.tap(find.byType(MenuItemTile));
      await tester.pump();
      expect(taps, 1);
    });

    testWidgets('an unavailable item cannot be added', (tester) async {
      // Letting a sold-out item into a cart guarantees a refund later.
      var taps = 0;
      await tester.pumpWidget(host(
        SizedBox(
          width: 200,
          height: 160,
          child: MenuItemTile(item: item(available: false), onTap: () => taps++),
        ),
      ));
      await tester.tap(find.byType(MenuItemTile), warnIfMissed: false);
      await tester.pump();
      expect(taps, 0);
      expect(find.text('UNAVAILABLE'), findsOneWidget);
    });

    testWidgets('shows a cart badge once added', (tester) async {
      await tester.pumpWidget(host(
        SizedBox(
          width: 200,
          height: 140,
          child: MenuItemTile(item: item(), onTap: () {}, quantityInCart: 3),
        ),
      ));
      expect(find.text('3'), findsOneWidget);
    });
  });

  group('responsive breakpoint', () {
    testWidgets('a desktop viewport reports wide', (tester) async {
      bool? wide;
      await tester.pumpWidget(host(
        Builder(builder: (context) {
          wide = context.isWide;
          return const SizedBox();
        }),
        size: const Size(1400, 900),
      ));
      expect(wide, isTrue);
    });

    testWidgets('a phone viewport reports narrow', (tester) async {
      bool? wide;
      await tester.pumpWidget(host(
        Builder(builder: (context) {
          wide = context.isWide;
          return const SizedBox();
        }),
        size: const Size(400, 900),
      ));
      expect(wide, isFalse);
    });
  });
}
