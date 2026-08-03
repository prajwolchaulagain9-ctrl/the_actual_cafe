import 'package:decimal/decimal.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// Tests for khata credit limits.
///
/// The distinction these exist to protect: **null is not zero.**
/// `khata_credit_limit = NULL` means no limit has been configured.
/// `khata_credit_limit = 0.00` means this customer may not buy on credit.
/// Collapsing the two would refuse credit to every customer in every cafe the
/// moment the column shipped, because none of them have a limit set yet.
void main() {
  Customer customer({
    String? limit,
    String balance = '0',
  }) =>
      Customer(
        id: 'c1',
        phone: '9800000000',
        name: 'Ram',
        loyaltyPoints: 0,
        khataBalance: Decimal.parse(balance),
        totalVisits: 0,
        totalSpent: Decimal.zero,
        khataCreditLimit: limit == null ? null : Decimal.parse(limit),
      );

  group('no limit configured (null)', () {
    test('never blocks a charge, however large', () {
      final c = customer(balance: '50000');
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('999999')), isFalse);
    });

    test('reports null available credit rather than zero', () {
      // Zero would render as "Rs 0.00 available" in the UI — telling a cashier
      // the customer is maxed out when no limit exists at all.
      expect(customer().khataCreditAvailable, isNull);
    });
  });

  group('a limit of zero means no credit', () {
    test('blocks any charge', () {
      final c = customer(limit: '0');
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('0.01')), isTrue);
    });

    test('reports zero available credit, not null', () {
      expect(customer(limit: '0').khataCreditAvailable, Decimal.zero);
    });
  });

  group('a configured limit', () {
    test('allows a charge that lands exactly on the limit', () {
      // The limit is a ceiling the customer may reach, not one they must stay
      // under. Rs 1000 of credit means Rs 1000 is spendable.
      final c = customer(limit: '1000', balance: '400');
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('600')), isFalse);
    });

    test('blocks a charge one paisa over the limit', () {
      final c = customer(limit: '1000', balance: '400');
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('600.01')), isTrue);
    });

    test('counts the existing balance, not just the new charge', () {
      // The bug this catches: checking `amount > limit` instead of
      // `balance + amount > limit` lets a customer at Rs 990 of Rs 1000 take
      // another Rs 990 charge.
      final c = customer(limit: '1000', balance: '990');
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('990')), isTrue);
    });

    test('reports remaining credit', () {
      final c = customer(limit: '1000', balance: '250.50');
      expect(c.khataCreditAvailable, Decimal.parse('749.50'));
    });

    test('clamps available credit at zero when already over the limit', () {
      // Happens when an owner lowers a limit below a customer's existing debt.
      // Negative available credit would render as "Rs -500.00 available".
      final c = customer(limit: '1000', balance: '1500');
      expect(c.khataCreditAvailable, Decimal.zero);
    });

    test('a customer already over the limit is blocked from any new charge', () {
      final c = customer(limit: '1000', balance: '1500');
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('1')), isTrue);
    });
  });

  group('JSON', () {
    test('a missing khata_credit_limit key parses as null, not zero', () {
      // This is the whole ballgame. `json.money()` returns Decimal.zero for a
      // missing key, so reading this field the usual way would turn every
      // customer the server has not migrated into a cash-only account.
      final c = Customer.fromJson(const {
        'id': 'c1',
        'phone': '9800000000',
        'loyalty_points': 0,
        'khata_balance': '0',
        'total_visits': 0,
        'total_spent': '0',
      });
      expect(c.khataCreditLimit, isNull);
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('5000')), isFalse);
    });

    test('an explicit null parses as null', () {
      final c = Customer.fromJson(const {
        'id': 'c1',
        'phone': '9800000000',
        'loyalty_points': 0,
        'khata_balance': '0',
        'total_visits': 0,
        'total_spent': '0',
        'khata_credit_limit': null,
      });
      expect(c.khataCreditLimit, isNull);
    });

    test('an explicit zero parses as zero, and blocks credit', () {
      final c = Customer.fromJson(const {
        'id': 'c1',
        'phone': '9800000000',
        'loyalty_points': 0,
        'khata_balance': '0',
        'total_visits': 0,
        'total_spent': '0',
        'khata_credit_limit': '0.00',
      });
      expect(c.khataCreditLimit, Decimal.zero);
      expect(c.khataChargeWouldExceedLimit(Decimal.parse('0.01')), isTrue);
    });

    test('a decimal string keeps its precision', () {
      // Prisma serialises Decimal columns as strings. Parsing through a double
      // is the bug the money layer exists to prevent.
      final c = Customer.fromJson(const {
        'id': 'c1',
        'phone': '9800000000',
        'loyalty_points': 0,
        'khata_balance': '0',
        'total_visits': 0,
        'total_spent': '0',
        'khata_credit_limit': '2500.75',
      });
      expect(c.khataCreditLimit, Decimal.parse('2500.75'));
    });
  });
}
