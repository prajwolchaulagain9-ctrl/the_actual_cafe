import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// Asserts every enum wire value matches `frontend/prisma/schema.prisma`.
///
/// These strings cross the network. A single mismatch (`kitchenStaff` instead of
/// `kitchen_staff`) does not fail loudly — it silently decodes to `unknown` and
/// the app quietly stops recognising a role or status. Hence the exhaustive list.
void main() {
  group('wire values match the Prisma schema', () {
    test('UserRole', () {
      expect(UserRole.platformAdmin.wire, 'platform_admin');
      expect(UserRole.cafeOwner.wire, 'cafe_owner');
      expect(UserRole.branchAdmin.wire, 'branch_admin');
      expect(UserRole.admin.wire, 'admin');
      expect(UserRole.staff.wire, 'staff');
      expect(UserRole.waiter.wire, 'waiter');
      expect(UserRole.kitchenStaff.wire, 'kitchen_staff');
      expect(UserRole.cashier.wire, 'cashier');
      expect(UserRole.customer.wire, 'customer');
    });

    test('OrderStatus', () {
      expect(
        OrderStatus.values.where((v) => v != OrderStatus.unknown).map((v) => v.wire),
        ['pending', 'confirmed', 'preparing', 'ready', 'served', 'billed',
         'completed', 'cancelled'],
      );
    });

    test('OrderType uses snake_case dine_in', () {
      expect(OrderType.dineIn.wire, 'dine_in');
      expect(OrderType.takeaway.wire, 'takeaway');
    });

    test('PaymentMethod covers all six methods', () {
      expect(
        PaymentMethod.values.where((v) => v != PaymentMethod.unknown).map((v) => v.wire),
        ['cash', 'card', 'esewa', 'khalti', 'khata', 'bank'],
      );
    });

    test('PaymentStatus', () {
      expect(
        PaymentStatus.values.where((v) => v != PaymentStatus.unknown).map((v) => v.wire),
        ['unpaid', 'paid', 'partial'],
      );
    });

    test('TableStatus', () {
      expect(
        TableStatus.values.where((v) => v != TableStatus.unknown).map((v) => v.wire),
        ['available', 'occupied', 'reserved', 'cleaning'],
      );
    });

    test('ExpenseCategory covers all eight categories', () {
      expect(
        ExpenseCategory.values.where((v) => v != ExpenseCategory.unknown).length,
        8,
      );
    });

    test('NotificationRecipientRole', () {
      expect(NotificationRecipientRole.kitchenStaff.wire, 'kitchen_staff');
    });
  });

  group('round-tripping', () {
    test('every enum decodes back to itself', () {
      for (final v in UserRole.values) {
        expect(UserRole.fromWire(v.wire), v);
      }
      for (final v in OrderStatus.values) {
        expect(OrderStatus.fromWire(v.wire), v);
      }
      for (final v in OrderType.values) {
        expect(OrderType.fromWire(v.wire), v);
      }
      for (final v in PaymentMethod.values) {
        expect(PaymentMethod.fromWire(v.wire), v);
      }
      for (final v in PaymentStatus.values) {
        expect(PaymentStatus.fromWire(v.wire), v);
      }
      for (final v in OrderItemStatus.values) {
        expect(OrderItemStatus.fromWire(v.wire), v);
      }
      for (final v in TableStatus.values) {
        expect(TableStatus.fromWire(v.wire), v);
      }
      for (final v in DiscountType.values) {
        expect(DiscountType.fromWire(v.wire), v);
      }
      for (final v in ExpenseCategory.values) {
        expect(ExpenseCategory.fromWire(v.wire), v);
      }
    });

    test('an unrecognised value degrades instead of throwing', () {
      // Forward compatibility: a server that gains a new enum member must not
      // crash an older build mid-shift.
      expect(OrderStatus.fromWire('teleported'), OrderStatus.unknown);
      expect(UserRole.fromWire(null), UserRole.unknown);
      expect(PaymentMethod.fromWireOrNull(null), isNull);
    });
  });

  group('role predicates mirror frontend/lib/money.ts', () {
    test('STAFF_ROLES contains exactly eight roles', () {
      final staff = UserRole.values.where((r) => r.isStaff).toList();
      expect(staff.length, 8);
      expect(staff.contains(UserRole.customer), isFalse);
      expect(staff.contains(UserRole.unknown), isFalse);
    });

    test('cashier is staff — the Phase 0.5 middleware bug', () {
      // middleware.ts omitted CASHIER from the /staff allow-list even though
      // the role is in STAFF_ROLES, bouncing cashiers to the login page.
      expect(UserRole.cashier.isStaff, isTrue);
      expect(UserRole.cashier.isCafeManager, isFalse);
    });

    test('CAFE_MANAGER_ROLES contains exactly four roles', () {
      final managers = UserRole.values.where((r) => r.isCafeManager).toList();
      expect(managers.length, 4);
      expect(managers.contains(UserRole.waiter), isFalse);
    });

    test('every manager is also staff', () {
      for (final r in UserRole.values.where((r) => r.isCafeManager)) {
        expect(r.isStaff, isTrue, reason: '${r.wire} manages but is not staff');
      }
    });

    test('a customer is neither staff nor manager', () {
      expect(UserRole.customer.isStaff, isFalse);
      expect(UserRole.customer.isCafeManager, isFalse);
      expect(UserRole.customer.isCustomer, isTrue);
    });
  });

  group('OrderStatus.canTransitionTo mirrors the server graph', () {
    test('the happy path advances one step at a time', () {
      expect(OrderStatus.pending.canTransitionTo(OrderStatus.confirmed), isTrue);
      expect(OrderStatus.confirmed.canTransitionTo(OrderStatus.preparing), isTrue);
      expect(OrderStatus.preparing.canTransitionTo(OrderStatus.ready), isTrue);
      expect(OrderStatus.ready.canTransitionTo(OrderStatus.served), isTrue);
      expect(OrderStatus.served.canTransitionTo(OrderStatus.billed), isTrue);
      expect(OrderStatus.billed.canTransitionTo(OrderStatus.completed), isTrue);
    });

    test('skipping a step is refused', () {
      expect(OrderStatus.pending.canTransitionTo(OrderStatus.ready), isFalse);
      expect(OrderStatus.pending.canTransitionTo(OrderStatus.completed), isFalse);
      expect(OrderStatus.preparing.canTransitionTo(OrderStatus.billed), isFalse);
    });

    test('anything but a terminal state can be cancelled', () {
      for (final s in [
        OrderStatus.pending, OrderStatus.confirmed, OrderStatus.preparing,
        OrderStatus.ready, OrderStatus.served, OrderStatus.billed,
      ]) {
        expect(s.canTransitionTo(OrderStatus.cancelled), isTrue,
            reason: '${s.wire} should be cancellable');
      }
    });

    test('terminal states are dead ends', () {
      expect(OrderStatus.completed.isTerminal, isTrue);
      expect(OrderStatus.cancelled.isTerminal, isTrue);
      for (final target in OrderStatus.values) {
        expect(OrderStatus.completed.canTransitionTo(target), isFalse);
        expect(OrderStatus.cancelled.canTransitionTo(target), isFalse);
      }
    });

    test('no status can transition to itself', () {
      for (final s in OrderStatus.values) {
        expect(s.canTransitionTo(s), isFalse, reason: '${s.wire} -> itself');
      }
    });
  });

  group('offline payment policy', () {
    test('every payment method is allowed offline', () {
      // Staff carry mobile data, customers complete wallet/bank payments on
      // their own phones, and the backend never calls a payment gateway — it
      // only records which method was used. So nothing is gated on being online.
      for (final m in PaymentMethod.values.where((m) => m != PaymentMethod.unknown)) {
        expect(m.isOfflineSafe, isTrue, reason: '${m.wire} must work offline');
        expect(OfflinePaymentPolicy.allows(m), isTrue, reason: m.wire);
      }
    });

    test('all six real methods are in allowedOffline', () {
      expect(OfflinePaymentPolicy.allowedOffline.length, 6);
      expect(
        OfflinePaymentPolicy.allowedOffline.toSet(),
        PaymentMethod.values.where((m) => m != PaymentMethod.unknown).toSet(),
      );
    });

    test('nothing is rejected', () {
      for (final m in PaymentMethod.values) {
        expect(OfflinePaymentPolicy.rejectionReason(m), isNull, reason: m.wire);
      }
    });

    test('khata warns about a possibly stale balance', () {
      // The charge records and syncs correctly — idempotency handles replay.
      // What can be stale is the balance shown at the till, so a customer may
      // go further into credit than the cashier can see. A warning, not a block.
      expect(PaymentMethod.khata.offlineCaution, isTrue);
      final warning = OfflinePaymentPolicy.warningFor(PaymentMethod.khata);
      expect(warning, isNotNull);
      expect(warning, contains('out of date'));
    });

    test('no other method carries a caution', () {
      for (final m in PaymentMethod.values.where((m) => m != PaymentMethod.khata)) {
        expect(m.offlineCaution, isFalse, reason: m.wire);
        expect(OfflinePaymentPolicy.warningFor(m), isNull, reason: m.wire);
      }
    });

    test('a warning never blocks the sale', () {
      // The distinction that matters: cautioned is still allowed.
      expect(PaymentMethod.khata.offlineCaution, isTrue);
      expect(PaymentMethod.khata.isOfflineSafe, isTrue);
    });
  });
}
