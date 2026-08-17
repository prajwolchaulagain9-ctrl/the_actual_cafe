import 'package:decimal/decimal.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// Model parsing tests using payload shapes captured from the real API.
///
/// The routes are hand-written TypeScript with `Record<string, unknown>` update
/// payloads, so nulls turn up in fields the types imply are non-null. A hard
/// cast would crash a waiter's tablet mid-shift over a cosmetic field, so every
/// reader must degrade instead.
void main() {
  Decimal d(String s) => Decimal.parse(s);

  group('Order.fromJson', () {
    // Shape returned by GET /orders (with joined relations).
    final payload = <String, dynamic>{
      'id': 'def01ca8-809e-4b84-9089-a722c8937660',
      'cafe_id': '1c2def8b-a158-46be-a058-572cc63c5474',
      'status': 'completed',
      'order_type': 'dine_in',
      'subtotal': '800.00',
      'vat_amount': '92.04',
      'discount_amount': '0.00',
      'loyalty_discount_amount': '0.00',
      'grand_total': '800.00',
      'payment_status': 'paid',
      'payment_method': 'cash',
      'bill_number': 'B20260729-001',
      'created_at': '2026-07-29T08:15:00.000Z',
      'billed_at': '2026-07-29T09:02:00.000Z',
      'loyalty_points_earned': 8,
      'table': {'id': 't1', 'name': 'T-7'},
      'waiter': {'id': 'w1', 'name': 'Sita'},
      'items': [
        {
          'id': 'oi1',
          'menu_item_id': 'mi1',
          'quantity': 2,
          'unit_price': '250.00',
          'subtotal': '500.00',
          'status': 'served',
          'menu_item': {'name_en': 'Chicken Momo', 'name_ne': 'कुखुरा मम'},
        },
        {
          'id': 'oi2',
          'menu_item_id': 'mi2',
          'quantity': 1,
          'unit_price': '300.00',
          'subtotal': '300.00',
          'status': 'served',
          'menu_item': {'name_en': 'Thukpa', 'name_ne': 'थुक्पा'},
        },
      ],
    };

    test('parses scalars, enums and money', () {
      final order = Order.fromJson(payload);
      expect(order.id, 'def01ca8-809e-4b84-9089-a722c8937660');
      expect(order.status, OrderStatus.completed);
      expect(order.orderType, OrderType.dineIn);
      expect(order.paymentStatus, PaymentStatus.paid);
      expect(order.paymentMethod, PaymentMethod.cash);
      expect(order.grandTotal, d('800.00'));
      expect(order.vatAmount, d('92.04'));
      expect(order.isPaid, isTrue);
      expect(order.isActive, isFalse);
    });

    test('flattens joined relations', () {
      final order = Order.fromJson(payload);
      expect(order.tableName, 'T-7');
      expect(order.waiterName, 'Sita');
      expect(order.tableLabel, 'T-7');
    });

    test('parses nested items with denormalised names', () {
      final order = Order.fromJson(payload);
      expect(order.items.length, 2);
      expect(order.items[0].nameEn, 'Chicken Momo');
      expect(order.items[0].nameNe, 'कुखुरा मम');
      expect(order.items[0].unitPrice, d('250.00'));
      expect(order.itemCount, 3);
    });

    test('line subtotals reconcile against the order total', () {
      final order = Order.fromJson(payload);
      final sum =
          order.items.fold(Decimal.zero, (Decimal a, i) => a + i.subtotal);
      expect(sum, order.grandTotal);
    });

    test('timestamps are UTC', () {
      final order = Order.fromJson(payload);
      expect(order.createdAt.isUtc, isTrue);
      expect(order.billedAt!.isUtc, isTrue);
    });

    test('takeaway with no table falls back to a Takeaway label', () {
      final order = Order.fromJson({
        ...payload,
        'order_type': 'takeaway',
        'table': null,
        'table_id': null,
      });
      expect(order.tableName, isNull);
      expect(order.tableLabel, 'Takeaway');
    });

    test('an unnumbered bill falls back to a short id, as the web app does',
        () {
      final order = Order.fromJson({...payload, 'bill_number': null});
      expect(order.displayBillNumber, 'DEF01CA8');
    });

    test('a nearly empty payload does not throw', () {
      final order = Order.fromJson({'id': 'x'});
      expect(order.id, 'x');
      expect(order.status, OrderStatus.unknown);
      expect(order.grandTotal, Decimal.zero);
      expect(order.items, isEmpty);
    });

    test('an entirely empty payload does not throw', () {
      final order = Order.fromJson(const {});
      expect(order.id, '');
      expect(order.itemCount, 0);
    });

    test('malformed items are skipped, not fatal', () {
      final order = Order.fromJson({
        ...payload,
        'items': [
          'not-an-object',
          42,
          null,
          {'id': 'ok', 'quantity': 1}
        ],
      });
      expect(order.items.length, 1);
      expect(order.items.first.id, 'ok');
    });

    test('carries the offline idempotency key when present', () {
      final order =
          Order.fromJson({...payload, 'client_order_id': 'dev-D1-99'});
      expect(order.clientOrderId, 'dev-D1-99');
    });
  });

  group('MenuItem.fromJson', () {
    test('applies a percentage special to the effective price', () {
      final item = MenuItem.fromJson({
        'id': 'mi1',
        'category_id': 'c1',
        'name_en': 'Momo',
        'name_ne': 'मम',
        'price': '200.00',
        'is_available': true,
        'is_todays_special': true,
        'special_discount_type': 'percentage',
        'special_discount_value': '25.00',
      });
      expect(item.price, d('200.00'));
      expect(item.effectivePrice, d('150.00'));
      expect(item.isDiscounted, isTrue);
    });

    test('an item with no special charges list price', () {
      final item = MenuItem.fromJson({
        'id': 'mi2',
        'category_id': 'c1',
        'name_en': 'Tea',
        'name_ne': 'चिया',
        'price': '50.00',
        'is_available': true,
      });
      expect(item.effectivePrice, d('50.00'));
      expect(item.isDiscounted, isFalse);
    });

    test('is_available defaults to true when the field is absent', () {
      // Omitting the field must not silently hide the whole menu.
      final item = MenuItem.fromJson({
        'id': 'mi3',
        'category_id': 'c1',
        'name_en': 'X',
        'name_ne': 'X',
        'price': '10',
      });
      expect(item.isAvailable, isTrue);
    });

    test('tinyint 0/1 decodes as a bool', () {
      final item = MenuItem.fromJson({
        'id': 'mi4',
        'category_id': 'c1',
        'name_en': 'X',
        'name_ne': 'X',
        'price': '10',
        'is_available': 0,
        'is_featured': 1,
      });
      expect(item.isAvailable, isFalse);
      expect(item.isFeatured, isTrue);
    });
  });

  group('CafeSettings.fromJson', () {
    test('reads the configured VAT rate', () {
      final s = CafeSettings.fromJson({
        'cafe_id': 'c1',
        'cafe_name': 'Everest Cafe',
        'vat_percentage': '13.00',
        'currency': 'NPR',
        'timezone': 'Asia/Kathmandu',
        'pan_number': '301234567',
      });
      expect(s.vatPercentage, d('13.00'));
      expect(s.chargesVat, isTrue);
      expect(s.panNumber, '301234567');
    });

    test('a 0% cafe charges no VAT', () {
      final s = CafeSettings.fromJson({
        'cafe_id': 'c1',
        'cafe_name': 'Small Tea Shop',
        'vat_percentage': '0.00',
      });
      expect(s.chargesVat, isFalse);
    });

    test('a missing rate defaults to 13, matching the server', () {
      final s = CafeSettings.fromJson({'cafe_id': 'c1', 'cafe_name': 'X'});
      expect(s.vatPercentage, d('13'));
      expect(s.currency, 'NPR');
      expect(s.timezone, 'Asia/Kathmandu');
    });
  });

  group('AuthUser.fromJson', () {
    test('parses the login response user object', () {
      final u = AuthUser.fromJson({
        'id': 'u1',
        'name': 'Saroj',
        'role': 'cashier',
        'cafe_id': 'c1',
      });
      expect(u.role, UserRole.cashier);
      expect(u.role.isStaff, isTrue);
      expect(u.forcePasswordChange, isFalse);
    });

    test('surfaces the forced password change flag', () {
      final u = AuthUser.fromJson({
        'id': 'u1',
        'name': 'New Staff',
        'role': 'waiter',
        'force_password_change': true,
      });
      expect(u.forcePasswordChange, isTrue);
    });
  });

  group('AppNotification.fromJson', () {
    test('flags a call-waiter alert as urgent', () {
      final n = AppNotification.fromJson({
        'id': 'n1',
        'event_type': 'notification:call_waiter',
        'title': 'Table 7 needs help',
        'message': 'Customer called a waiter',
        'status': 'pending',
        'created_at': '2026-07-31T10:00:00.000Z',
      });
      expect(n.isUrgent, isTrue);
      expect(n.needsAcknowledgement, isTrue);
    });

    test('an acknowledged alert no longer needs action', () {
      final n = AppNotification.fromJson({
        'id': 'n2',
        'event_type': 'order:ready',
        'title': 'Ready',
        'message': 'Order ready',
        'status': 'acknowledged',
        'created_at': '2026-07-31T10:00:00.000Z',
      });
      expect(n.isUrgent, isFalse);
      expect(n.needsAcknowledgement, isFalse);
    });

    test('parses who handled an acknowledged alert', () {
      final n = AppNotification.fromJson({
        'id': 'n3',
        'event_type': 'call_waiter',
        'title': 'Handled',
        'message': 'Table call handled',
        'status': 'acknowledged',
        'created_at': '2026-07-31T10:00:00.000Z',
        'acknowledged_by_user': {'id': 'u7', 'name': 'Maya'},
      });
      expect(n.acknowledgedByUserId, 'u7');
      expect(n.acknowledgedByName, 'Maya');
    });
  });

  group('CafeTable.fromJson', () {
    test('parses status and assigned staff', () {
      final t = CafeTable.fromJson({
        'id': 't1',
        'name': 'T-7',
        'capacity': 4,
        'status': 'occupied',
        'qr_token': 'abc123',
        'assigned_staff': {'id': 'w1', 'name': 'Sita'},
        'assigned_staff_id': 'w1',
      });
      expect(t.status, TableStatus.occupied);
      expect(t.isFree, isFalse);
      expect(t.assignedStaffName, 'Sita');
    });
  });

  group('Customer.fromJson', () {
    test('tracks an outstanding khata balance', () {
      final c = Customer.fromJson({
        'id': 'cu1',
        'phone': '9800000000',
        'name': 'Ram',
        'khata_balance': '450.50',
        'loyalty_points': 120,
        'total_visits': 7,
        'total_spent': '5400.00',
      });
      expect(c.khataBalance, d('450.50'));
      expect(c.owesMoney, isTrue);
      expect(c.displayName, 'Ram');
    });

    test('falls back to the phone number when unnamed', () {
      final c = Customer.fromJson({'id': 'cu2', 'phone': '9811111111'});
      expect(c.displayName, '9811111111');
      expect(c.owesMoney, isFalse);
    });
  });
}
