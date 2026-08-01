import 'package:decimal/decimal.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// Golden tests asserting the Dart money math agrees with the TypeScript
/// implementation in `frontend/lib/money.ts` and `frontend/lib/receipt.ts`.
///
/// The expected values here are the *actual observed output* of the TS code
/// (captured via `npm run verify:receipt`), not values re-derived in Dart. If a
/// test here fails, the two implementations have diverged and receipts printed
/// by the desktop app would disagree with the ones the server generates.
void main() {
  Decimal d(String s) => Decimal.parse(s);

  group('Money.round', () {
    test('rounds to 2dp half-away-from-zero', () {
      expect(Money.round(d('1.005')), d('1.01'));
      expect(Money.round(d('1.004')), d('1.00'));
      expect(Money.round(d('99.995')), d('100.00'));
      expect(Money.round(d('0.125')), d('0.13'));
    });

    test('leaves exact values untouched', () {
      expect(Money.round(d('615')), d('615'));
      expect(Money.round(d('0')), Decimal.zero);
    });

    test('binary floating point cannot corrupt a total', () {
      // The canonical double failure: 0.1 + 0.2 != 0.3 in IEEE-754.
      // This is precisely why the schema uses Decimal(10,2) and why this
      // package refuses to use `double` for currency.
      final sum = d('0.1') + d('0.2');
      expect(sum, d('0.3'));
      expect(Money.round(sum).toStringAsFixed(2), '0.30');
    });
  });

  group('Money.vatInclusive — matches the TS verify:receipt output', () {
    test('13% on 615 (the case the old renderer broke)', () {
      // From frontend: taxable 544.25 + vat 70.75 == 615.00
      final vat = Money.vatInclusive(d('615'), d('13'));
      expect(vat, d('70.75'));
      expect(Money.taxableBase(d('615'), d('13')), d('544.25'));
      expect(vat + Money.taxableBase(d('615'), d('13')), d('615'));
    });

    test('13% on 800 (verified live against the running server)', () {
      // verify:e2e observed: gross 800 | 13% VAT 92.04 | total 800
      expect(Money.vatInclusive(d('800'), d('13')), d('92.04'));
      expect(Money.taxableBase(d('800'), d('13')), d('707.96'));
    });

    test('0% yields no tax at all', () {
      // A cafe below the VAT threshold must not print a phantom tax line.
      expect(Money.vatInclusive(d('300'), Decimal.zero), Decimal.zero);
      expect(Money.taxableBase(d('300'), Decimal.zero), d('300'));
    });

    test('10% proves the rate is not hardcoded to 13', () {
      expect(Money.vatInclusive(d('110'), d('10')), d('10'));
      expect(Money.taxableBase(d('110'), d('10')), d('100'));
    });

    test('taxable + vat == grand total across many values', () {
      // The invariant that makes an invoice auditable. Brute-forced because a
      // single rounding slip only shows up on specific amounts.
      for (final rate in ['0', '5', '10', '13', '15']) {
        for (var cents = 1; cents <= 2000; cents++) {
          final total = (Decimal.fromInt(cents) / Decimal.fromInt(4))
              .toDecimal(scaleOnInfinitePrecision: 2);
          final vat = Money.vatInclusive(total, d(rate));
          final taxable = Money.taxableBase(total, d(rate));
          expect(taxable + vat, Money.round(total),
              reason: 'rate $rate% total $total: $taxable + $vat');
        }
      }
    });
  });

  group('Money.percentageOff', () {
    test('applies a percentage', () {
      expect(Money.percentageOff(d('1000'), d('10')), d('900'));
      expect(Money.percentageOff(d('250'), d('15')), d('212.50'));
    });

    test('clamps at zero rather than going negative', () {
      expect(Money.percentageOff(d('100'), d('150')), Decimal.zero);
    });

    test('a 33% discount does not drift', () {
      // 333.33 off 1010.00 — the kind of value that breaks with doubles.
      expect(Money.percentageOff(d('1010'), d('33')), d('676.70'));
    });
  });

  group('Money.split — no paisa created or destroyed', () {
    test('100 split 3 ways sums back to exactly 100', () {
      final parts = Money.split(d('100'), 3);
      expect(parts.length, 3);
      expect(parts.reduce((a, b) => a + b), d('100'));
      // Remainder lands on the earliest share.
      expect(parts[0], d('33.34'));
      expect(parts[1], d('33.33'));
      expect(parts[2], d('33.33'));
    });

    test('even split is exact', () {
      final parts = Money.split(d('100'), 4);
      expect(parts.every((p) => p == d('25')), isTrue);
      expect(parts.reduce((a, b) => a + b), d('100'));
    });

    test('sum is preserved for every split of many totals', () {
      for (var cents = 1; cents <= 500; cents++) {
        final total = (Decimal.fromInt(cents) / Decimal.fromInt(7))
            .toDecimal(scaleOnInfinitePrecision: 2);
        for (var ways = 1; ways <= 8; ways++) {
          final parts = Money.split(total, ways);
          expect(parts.reduce((a, b) => a + b), Money.round(total),
              reason: 'total $total split $ways ways');
        }
      }
    });

    test('non-positive ways yields nothing rather than dividing by zero', () {
      expect(Money.split(d('100'), 0), isEmpty);
      expect(Money.split(d('100'), -1), isEmpty);
    });
  });

  group('Money.effectivePrice — mirrors getEffectivePrice', () {
    test('no special returns the list price', () {
      expect(
        Money.effectivePrice(price: d('200'), isTodaysSpecial: false),
        d('200'),
      );
    });

    test('special flag without a value returns the list price', () {
      expect(
        Money.effectivePrice(price: d('200'), isTodaysSpecial: true),
        d('200'),
      );
    });

    test('percentage special', () {
      expect(
        Money.effectivePrice(
          price: d('200'),
          isTodaysSpecial: true,
          discountType: 'percentage',
          discountValue: d('25'),
        ),
        d('150'),
      );
    });

    test('flat special', () {
      expect(
        Money.effectivePrice(
          price: d('200'),
          isTodaysSpecial: true,
          discountType: 'flat',
          discountValue: d('45'),
        ),
        d('155'),
      );
    });

    test('flat special larger than the price clamps at zero', () {
      expect(
        Money.effectivePrice(
          price: d('50'),
          isTodaysSpecial: true,
          discountType: 'flat',
          discountValue: d('80'),
        ),
        Decimal.zero,
      );
    });

    test('unrecognised discount type is ignored', () {
      expect(
        Money.effectivePrice(
          price: d('200'),
          isTodaysSpecial: true,
          discountType: 'buy_one_get_one',
          discountValue: d('1'),
        ),
        d('200'),
      );
    });
  });

  group('Money.parse — tolerates every shape the API sends', () {
    test('Prisma Decimal columns arrive as strings', () {
      expect(Money.parse('1234.56'), d('1234.56'));
      expect(Money.parse('0.00'), Decimal.zero);
    });

    test('accepts ints and doubles', () {
      expect(Money.parse(500), d('500'));
      expect(Money.parse(12.5), d('12.5'));
    });

    test('a double keeps its shortest representation', () {
      // Not 0.1000000000000000055511151231257827.
      expect(Money.parse(0.1).toString(), '0.1');
    });

    test('null, empty and garbage degrade to zero rather than throwing', () {
      expect(Money.parse(null), Decimal.zero);
      expect(Money.parse(''), Decimal.zero);
      expect(Money.parse('   '), Decimal.zero);
      expect(Money.parse('not-a-number'), Decimal.zero);
      expect(Money.parse(double.nan), Decimal.zero);
      expect(Money.parse(double.infinity), Decimal.zero);
      expect(Money.parse(const {}), Decimal.zero);
    });
  });

  group('amountInWords — matches the TS output exactly', () {
    test('values captured from npm run verify:receipt', () {
      expect(amountInWords(d('615')), 'Six Hundred Fifteen Rupees Only');
      expect(amountInWords(d('1000')), 'One Thousand Rupees Only');
      expect(amountInWords(d('125000')),
          'One Lakh Twenty Five Thousand Rupees Only');
      expect(amountInWords(d('10000000')), 'One Crore Rupees Only');
      expect(amountInWords(d('99.5')),
          'Ninety Nine Rupees and Fifty Paisa Only');
      expect(amountInWords(Decimal.zero), 'Zero Rupees Only');
    });

    test('South Asian scale, not Western millions', () {
      expect(amountInWords(d('100000')), 'One Lakh Rupees Only');
      expect(amountInWords(d('1000000')), 'Ten Lakh Rupees Only');
      expect(amountInWords(d('20000000')), 'Two Crore Rupees Only');
    });

    test('teens and tens', () {
      expect(amountInWords(d('11')), 'Eleven Rupees Only');
      expect(amountInWords(d('19')), 'Nineteen Rupees Only');
      expect(amountInWords(d('20')), 'Twenty Rupees Only');
      expect(amountInWords(d('21')), 'Twenty One Rupees Only');
      expect(amountInWords(d('90')), 'Ninety Rupees Only');
    });

    test('paisa-only amounts omit the rupee clause', () {
      expect(amountInWords(d('0.75')), 'Seventy Five Paisa Only');
      expect(amountInWords(d('0.05')), 'Five Paisa Only');
    });

    test('hundreds compose correctly', () {
      expect(amountInWords(d('100')), 'One Hundred Rupees Only');
      expect(amountInWords(d('101')), 'One Hundred One Rupees Only');
      expect(amountInWords(d('999')),
          'Nine Hundred Ninety Nine Rupees Only');
    });

    test('paisa derive from the rounded value, never disagreeing with it', () {
      // 99.995 rounds to 100.00, so the words must say one hundred — not
      // "ninety nine ... and one hundred paisa".
      expect(amountInWords(d('99.995')), 'One Hundred Rupees Only');
    });
  });
}
