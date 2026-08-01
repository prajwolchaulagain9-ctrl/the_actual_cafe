import 'package:decimal/decimal.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// The cart is where a floating-point error would first enter a bill, and where
/// a mis-tap during a rush is most likely. Both are guarded here.
void main() {
  Decimal d(String s) => Decimal.parse(s);

  MenuItem item({
    String id = 'm1',
    String name = 'Chicken Momo',
    String price = '185.00',
    bool available = true,
    bool special = false,
    String discountType = 'percentage',
    String discountValue = '25.00',
  }) =>
      MenuItem.fromJson({
        'id': id,
        'category_id': 'c1',
        'name_en': name,
        'name_ne': name,
        'price': price,
        'is_available': available,
        'is_todays_special': special,
        if (special) 'special_discount_type': discountType,
        if (special) 'special_discount_value': discountValue,
      });

  group('adding items', () {
    test('a new cart is empty', () {
      const cart = Cart();
      expect(cart.isEmpty, isTrue);
      expect(cart.itemCount, 0);
      expect(cart.subtotal, Decimal.zero);
      expect(cart.grandTotal, Decimal.zero);
    });

    test('adds a line and totals it', () {
      final cart = const Cart().add(item(), quantity: 2);
      expect(cart.lines.length, 1);
      expect(cart.itemCount, 2);
      expect(cart.subtotal, d('370.00'));
    });

    test('adding the same item merges rather than duplicating', () {
      final cart = const Cart().add(item()).add(item()).add(item());
      expect(cart.lines.length, 1);
      expect(cart.itemCount, 3);
    });

    test('same item with different instructions stays a separate line', () {
      // "Momo, no onions" and "Momo" are different things to a kitchen and must
      // print as two lines.
      final cart = const Cart()
          .add(item())
          .add(item(), instructions: 'No onions');
      expect(cart.lines.length, 2);
      expect(cart.itemCount, 2);
    });

    test('an unavailable item cannot be added', () {
      // Letting a sold-out item reach the kitchen guarantees a refund later.
      final cart = const Cart().add(item(available: false));
      expect(cart.isEmpty, isTrue);
    });

    test('a non-positive quantity is ignored', () {
      final cart = const Cart().add(item(), quantity: 0).add(item(), quantity: -3);
      expect(cart.isEmpty, isTrue);
    });

    test('quantity is capped at 99', () {
      final cart = const Cart().add(item(), quantity: 99).add(item(), quantity: 5);
      expect(cart.lines.single.quantity, 99);
    });

    test('the cart is immutable — adding returns a new instance', () {
      const original = Cart();
      final next = original.add(item());
      expect(original.isEmpty, isTrue);
      expect(next.isNotEmpty, isTrue);
    });
  });

  group('quantities', () {
    test('setQuantity replaces the count', () {
      final cart = const Cart().add(item(), quantity: 2).setQuantity('m1', 5);
      expect(cart.lines.single.quantity, 5);
    });

    test('setting zero removes the line', () {
      final cart = const Cart().add(item()).setQuantity('m1', 0);
      expect(cart.isEmpty, isTrue);
    });

    test('remove drops only the matching line', () {
      final cart = const Cart()
          .add(item(id: 'a'))
          .add(item(id: 'b'))
          .remove('a');
      expect(cart.lines.single.item.id, 'b');
    });

    test('quantityOf reports what the tile badge shows', () {
      final cart = const Cart().add(item(id: 'a'), quantity: 3);
      expect(cart.quantityOf('a'), 3);
      expect(cart.quantityOf('nope'), 0);
    });

    test('clear keeps the table so the next order stays on it', () {
      final cart = const Cart()
          .withTable('t1', 'T-7')
          .add(item())
          .clear();
      expect(cart.isEmpty, isTrue);
      expect(cart.tableId, 't1');
    });
  });

  group('money', () {
    test('a special is charged at the discounted price', () {
      // 25% off 200 = 150, computed by the shared Money layer.
      final cart = const Cart().add(item(price: '200.00', special: true), quantity: 2);
      expect(cart.lines.single.unitPrice, d('150.00'));
      expect(cart.subtotal, d('300.00'));
    });

    test('mixed lines sum exactly', () {
      final cart = const Cart()
          .add(item(id: 'a', price: '185.00'), quantity: 2)
          .add(item(id: 'b', price: '245.00'));
      expect(cart.subtotal, d('615.00'));
      expect(cart.grandTotal, d('615.00'));
    });

    test('prices that break with doubles stay exact', () {
      // 0.1 + 0.2 != 0.3 in IEEE-754; a cart must never introduce that.
      final cart = const Cart()
          .add(item(id: 'a', price: '0.10'))
          .add(item(id: 'b', price: '0.20'));
      expect(cart.subtotal, d('0.30'));
    });

    test('a server-validated discount reduces the total', () {
      final cart = const Cart()
          .add(item(price: '1000.00'))
          .withDiscount(code: 'SAVE100', amount: d('100.00'));
      expect(cart.subtotal, d('1000.00'));
      expect(cart.grandTotal, d('900.00'));
    });

    test('an over-large discount clamps at zero, never negative', () {
      // A negative grand total would be a refund the POS never intended.
      final cart = const Cart()
          .add(item(price: '100.00'))
          .withDiscount(code: 'HUGE', amount: d('500.00'));
      expect(cart.grandTotal, Decimal.zero);
    });

    test('clearing the discount restores the full total', () {
      final cart = const Cart()
          .add(item(price: '500.00'))
          .withDiscount(code: 'X', amount: d('50.00'))
          .withDiscount();
      expect(cart.grandTotal, d('500.00'));
      expect(cart.discountCode, isNull);
    });

    test('a 50-line cart totals exactly', () {
      var cart = const Cart();
      for (var i = 0; i < 50; i++) {
        cart = cart.add(item(id: 'm$i', price: '33.33'));
      }
      expect(cart.subtotal, d('1666.50'));
    });
  });

  group('submission rules', () {
    test('an empty cart cannot be submitted', () {
      expect(const Cart().canSubmit, isFalse);
      expect(const Cart().blockedReason, contains('at least one item'));
    });

    test('dine-in requires a table', () {
      final cart = const Cart().add(item());
      expect(cart.canSubmit, isFalse);
      expect(cart.blockedReason, contains('table'));
    });

    test('dine-in with a table is submittable', () {
      final cart = const Cart().add(item()).withTable('t1', 'T-7');
      expect(cart.canSubmit, isTrue);
      expect(cart.blockedReason, isNull);
    });

    test('takeaway needs no table', () {
      final cart =
          const Cart().withOrderType(OrderType.takeaway).add(item());
      expect(cart.canSubmit, isTrue);
    });

    test('switching to takeaway releases the table', () {
      // Otherwise the floor plan shows a table occupied by an order that left.
      final cart = const Cart()
          .withTable('t1', 'T-7')
          .add(item())
          .withOrderType(OrderType.takeaway);
      expect(cart.tableId, isNull);
      expect(cart.isNotEmpty, isTrue);
    });
  });

  group('toCreateBody matches POST /orders', () {
    test('sends the wire enum values Prisma expects', () {
      final body = const Cart()
          .withTable('t1', 'T-7')
          .add(item(id: 'a'), quantity: 2)
          .toCreateBody();
      expect(body['order_type'], 'dine_in');
      expect(body['table_id'], 't1');
      final items = body['items'] as List;
      expect(items.length, 1);
      expect((items.first as Map)['menu_item_id'], 'a');
      expect((items.first as Map)['quantity'], 2);
    });

    test('omits empty optional fields rather than sending nulls', () {
      final body = const Cart()
          .withOrderType(OrderType.takeaway)
          .add(item())
          .toCreateBody();
      expect(body.containsKey('table_id'), isFalse);
      expect(body.containsKey('notes'), isFalse);
      expect(body.containsKey('customer_phone'), isFalse);
      expect(body.containsKey('discount_code'), isFalse);
    });

    test('includes instructions, notes and customer phone when set', () {
      final customer = Customer.fromJson({'id': 'c1', 'phone': '9800000000'});
      final body = const Cart()
          .withOrderType(OrderType.takeaway)
          .add(item(), instructions: 'No onions')
          .withNotes(notes: 'Birthday', kitchenNotes: 'Rush')
          .withCustomer(customer)
          .toCreateBody();
      expect((body['items'] as List).first, containsPair('special_instructions', 'No onions'));
      expect(body['notes'], 'Birthday');
      expect(body['kitchen_notes'], 'Rush');
      expect(body['customer_phone'], '9800000000');
    });
  });

  group('BillSplit', () {
    test('Rs 100 three ways sums back to exactly 100', () {
      final split = BillSplit(total: d('100'), ways: 3);
      expect(split.shares, [d('33.34'), d('33.33'), d('33.33')]);
      expect(split.reconciles, isTrue);
    });

    test('an even split is exact', () {
      final split = BillSplit(total: d('100'), ways: 4);
      expect(split.shares.every((s) => s == d('25')), isTrue);
      expect(split.reconciles, isTrue);
    });

    test('reconciles for many totals and party sizes', () {
      for (var cents = 1; cents <= 300; cents++) {
        final total = (Decimal.fromInt(cents) / Decimal.fromInt(3))
            .toDecimal(scaleOnInfinitePrecision: 2);
        for (var ways = 1; ways <= 6; ways++) {
          expect(BillSplit(total: total, ways: ways).reconciles, isTrue,
              reason: '$total / $ways');
        }
      }
    });

    test('rejects an absurd party size', () {
      expect(BillSplit(total: d('100'), ways: 0).isValid, isFalse);
      expect(BillSplit(total: d('100'), ways: 51).isValid, isFalse);
      expect(BillSplit(total: d('100'), ways: 2).isValid, isTrue);
    });
  });
}
