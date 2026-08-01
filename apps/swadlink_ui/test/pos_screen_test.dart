import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// Widget tests for the POS. These run headless, which is the point of keeping
/// the screens in a package: a cashier-facing regression is caught here rather
/// than on a till during a lunch rush.
void main() {
  Decimal d(String s) => Decimal.parse(s);

  final categories = [
    Category.fromJson(const {'id': 'c1', 'name_en': 'Momo', 'name_ne': 'मम'}),
    Category.fromJson(const {'id': 'c2', 'name_en': 'Drinks', 'name_ne': 'पेय'}),
  ];

  MenuItem menuItem({
    required String id,
    required String name,
    String categoryId = 'c1',
    String price = '185.00',
    bool available = true,
    String nameNe = 'मम',
  }) =>
      MenuItem.fromJson({
        'id': id, 'category_id': categoryId, 'name_en': name, 'name_ne': nameNe,
        'price': price, 'is_available': available,
      });

  final items = [
    menuItem(id: 'm1', name: 'Chicken Momo'),
    menuItem(id: 'm2', name: 'Veg Momo'),
    menuItem(id: 'm3', name: 'Masala Tea', categoryId: 'c2', price: '60.00',
        nameNe: 'चिया'),
  ];

  /// Hosts the POS at a chosen size, holding cart state like the real app.
  Widget host({
    Cart cart = const Cart(),
    Size size = const Size(1280, 900),
    bool isOnline = true,
    int queuedCount = 0,
    VoidCallback? onSubmit,
    VoidCallback? onSettle,
    void Function(Cart)? onCartChanged,
  }) {
    var current = cart;
    return MaterialApp(
      theme: SwadTheme.light(),
      home: MediaQuery(
        data: MediaQueryData(size: size),
        child: StatefulBuilder(
          builder: (context, setState) => PosScreen(
            categories: categories,
            items: items,
            cart: current,
            isOnline: isOnline,
            queuedCount: queuedCount,
            onCartChanged: (c) {
              onCartChanged?.call(c);
              setState(() => current = c);
            },
            onSubmit: onSubmit ?? () {},
            onSettle: onSettle ?? () {},
          ),
        ),
      ),
    );
  }

  group('menu grid', () {
    testWidgets('shows every item initially', (tester) async {
      await tester.pumpWidget(host());
      expect(find.text('Chicken Momo'), findsOneWidget);
      expect(find.text('Veg Momo'), findsOneWidget);
      expect(find.text('Masala Tea'), findsOneWidget);
    });

    testWidgets('filters by category', (tester) async {
      await tester.pumpWidget(host());
      await tester.tap(find.text('Drinks'));
      await tester.pumpAndSettle();
      expect(find.text('Masala Tea'), findsOneWidget);
      expect(find.text('Chicken Momo'), findsNothing);
    });

    testWidgets('All restores the full menu', (tester) async {
      await tester.pumpWidget(host());
      await tester.tap(find.text('Drinks'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('All'));
      await tester.pumpAndSettle();
      expect(find.text('Chicken Momo'), findsOneWidget);
    });

    testWidgets('search matches English names', (tester) async {
      await tester.pumpWidget(host());
      await tester.enterText(find.byKey(const ValueKey('pos-search')), 'tea');
      await tester.pumpAndSettle();
      expect(find.text('Masala Tea'), findsOneWidget);
      expect(find.text('Chicken Momo'), findsNothing);
    });

    testWidgets('search matches Devanagari names', (tester) async {
      // Staff type in whichever script is faster; both must work.
      await tester.pumpWidget(host());
      await tester.enterText(find.byKey(const ValueKey('pos-search')), 'चिया');
      await tester.pumpAndSettle();
      expect(find.text('Masala Tea'), findsOneWidget);
    });

    testWidgets('a search with no matches says so', (tester) async {
      await tester.pumpWidget(host());
      await tester.enterText(find.byKey(const ValueKey('pos-search')), 'pizza');
      await tester.pumpAndSettle();
      expect(find.text('No matches'), findsOneWidget);
    });

    testWidgets('tapping an item adds it to the cart', (tester) async {
      Cart? seen;
      await tester.pumpWidget(host(onCartChanged: (c) => seen = c));
      await tester.tap(find.byKey(const ValueKey('pos-item-m1')));
      await tester.pumpAndSettle();
      expect(seen!.itemCount, 1);
      expect(seen!.subtotal, d('185.00'));
    });

    testWidgets('tapping twice increments one line, not two', (tester) async {
      Cart? seen;
      await tester.pumpWidget(host(onCartChanged: (c) => seen = c));
      await tester.tap(find.byKey(const ValueKey('pos-item-m1')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('pos-item-m1')));
      await tester.pumpAndSettle();
      expect(seen!.lines.length, 1);
      expect(seen!.itemCount, 2);
    });

    testWidgets('a loading menu shows a spinner, not an empty grid',
        (tester) async {
      await tester.pumpWidget(MaterialApp(
        theme: SwadTheme.light(),
        home: PosScreen(
          categories: const [], items: const [], cart: const Cart(),
          loading: true,
          onCartChanged: (_) {}, onSubmit: () {}, onSettle: () {},
        ),
      ));
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });
  });

  group('cart panel', () {
    Cart seeded() => const Cart()
        .withTable('t1', 'T-7')
        .add(MenuItem.fromJson(const {
          'id': 'm1', 'category_id': 'c1', 'name_en': 'Chicken Momo',
          'name_ne': 'मम', 'price': '185.00', 'is_available': true,
        }), quantity: 2);

    testWidgets('shows the table, lines and total', (tester) async {
      await tester.pumpWidget(host(cart: seeded()));
      expect(find.text('T-7'), findsOneWidget);
      expect(find.text('Rs 370.00'), findsOneWidget);
    });

    testWidgets('an empty cart prompts rather than showing a blank pane',
        (tester) async {
      await tester.pumpWidget(host());
      expect(find.text('Tap items to add'), findsOneWidget);
    });

    testWidgets('the stepper updates the line and the total', (tester) async {
      await tester.pumpWidget(host(cart: seeded()));
      await tester.tap(find.byIcon(Icons.add).last);
      await tester.pumpAndSettle();
      expect(find.text('Rs 555.00'), findsOneWidget);
    });

    testWidgets('stepping to zero removes the line', (tester) async {
      // The fastest way to undo a mis-tap during a rush.
      final cart = const Cart().withTable('t1', 'T-7').add(
          MenuItem.fromJson(const {
            'id': 'm1', 'category_id': 'c1', 'name_en': 'Chicken Momo',
            'name_ne': 'मम', 'price': '185.00', 'is_available': true,
          }));
      await tester.pumpWidget(host(cart: cart));
      await tester.tap(find.byIcon(Icons.remove).last);
      await tester.pumpAndSettle();
      expect(find.text('Tap items to add'), findsOneWidget);
    });

    testWidgets('Clear empties the cart', (tester) async {
      await tester.pumpWidget(host(cart: seeded()));
      await tester.tap(find.text('Clear'));
      await tester.pumpAndSettle();
      expect(find.text('Tap items to add'), findsOneWidget);
    });

    testWidgets('a discount shows as a deduction', (tester) async {
      await tester.pumpWidget(host(
        cart: seeded().withDiscount(code: 'SAVE50', amount: d('50.00')),
      ));
      expect(find.text('Discount'), findsOneWidget);
      expect(find.text('Rs 320.00'), findsOneWidget);
    });
  });

  group('submission gating', () {
    testWidgets('actions are disabled with an empty cart', (tester) async {
      await tester.pumpWidget(host());
      final settle = tester.widget<FilledButton>(
          find.byKey(const ValueKey('cart-settle')));
      expect(settle.onPressed, isNull);
    });

    testWidgets('dine-in without a table explains why it is blocked',
        (tester) async {
      // A disabled button with no reason is the top POS support call.
      final cart = const Cart().add(menuItem(id: 'm1', name: 'Chicken Momo'));
      await tester.pumpWidget(host(cart: cart));
      expect(find.byKey(const ValueKey('cart-blocked-reason')), findsOneWidget);
      expect(find.textContaining('table'), findsWidgets);
    });

    testWidgets('a table enables both actions', (tester) async {
      final cart = const Cart()
          .withTable('t1', 'T-7')
          .add(menuItem(id: 'm1', name: 'Chicken Momo'));
      await tester.pumpWidget(host(cart: cart));
      final settle = tester.widget<FilledButton>(
          find.byKey(const ValueKey('cart-settle')));
      expect(settle.onPressed, isNotNull);
      expect(find.byKey(const ValueKey('cart-blocked-reason')), findsNothing);
    });

    testWidgets('takeaway needs no table', (tester) async {
      final cart = const Cart()
          .withOrderType(OrderType.takeaway)
          .add(menuItem(id: 'm1', name: 'Chicken Momo'));
      await tester.pumpWidget(host(cart: cart));
      expect(find.text('Takeaway'), findsOneWidget);
      final settle = tester.widget<FilledButton>(
          find.byKey(const ValueKey('cart-settle')));
      expect(settle.onPressed, isNotNull);
    });

    testWidgets('settle fires the callback', (tester) async {
      var fired = 0;
      final cart = const Cart()
          .withTable('t1', 'T-7')
          .add(menuItem(id: 'm1', name: 'Chicken Momo'));
      await tester.pumpWidget(host(cart: cart, onSettle: () => fired++));
      await tester.tap(find.byKey(const ValueKey('cart-settle')));
      await tester.pumpAndSettle();
      expect(fired, 1);
    });
  });

  group('responsive layout', () {
    testWidgets('a till shows menu and cart side by side', (tester) async {
      await tester.pumpWidget(host(size: const Size(1280, 900)));
      expect(find.text('Tap items to add'), findsOneWidget);
      expect(find.text('Chicken Momo'), findsOneWidget);
      expect(find.byKey(const ValueKey('pos-back-to-menu')), findsNothing);
    });

    testWidgets('a phone shows the menu with a cart button', (tester) async {
      final cart = const Cart()
          .withTable('t1', 'T-7')
          .add(menuItem(id: 'm1', name: 'Chicken Momo'));
      await tester.pumpWidget(host(cart: cart, size: const Size(420, 900)));
      expect(find.text('Chicken Momo'), findsOneWidget);
      // Cart is behind a button, so the total must be visible on it. Scoped to
      // the FAB: the same amount also appears on the menu tile.
      final fab = find.byKey(const ValueKey('pos-view-cart'));
      expect(fab, findsOneWidget);
      expect(
        find.descendant(of: fab, matching: find.textContaining('185.00')),
        findsOneWidget,
      );
    });

    testWidgets('a phone can open the cart and go back', (tester) async {
      final cart = const Cart()
          .withTable('t1', 'T-7')
          .add(menuItem(id: 'm1', name: 'Chicken Momo'));
      await tester.pumpWidget(host(cart: cart, size: const Size(420, 900)));
      await tester.tap(find.byKey(const ValueKey('pos-view-cart')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('cart-settle')), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('pos-back-to-menu')));
      await tester.pumpAndSettle();
      expect(find.text('Chicken Momo'), findsOneWidget);
    });

    testWidgets('no cart button when the cart is empty', (tester) async {
      await tester.pumpWidget(host(size: const Size(420, 900)));
      expect(find.byKey(const ValueKey('pos-view-cart')), findsNothing);
    });
  });

  group('offline state', () {
    testWidgets('offline is visible, with the queue depth', (tester) async {
      // A cashier must know the sale is queued, not lost.
      await tester.pumpWidget(host(isOnline: false, queuedCount: 3));
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
      expect(find.textContaining('3'), findsWidgets);
    });

    testWidgets('billing still works offline', (tester) async {
      var fired = 0;
      final cart = const Cart()
          .withTable('t1', 'T-7')
          .add(menuItem(id: 'm1', name: 'Chicken Momo'));
      await tester.pumpWidget(
          host(cart: cart, isOnline: false, onSettle: () => fired++));
      await tester.tap(find.byKey(const ValueKey('cart-settle')));
      await tester.pumpAndSettle();
      expect(fired, 1);
    });
  });
}
