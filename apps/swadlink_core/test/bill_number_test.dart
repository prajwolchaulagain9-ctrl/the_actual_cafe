import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// The offline bill-number minter is what lets a station keep billing with no
/// connectivity. Its failure mode is silent and expensive: a reissued number
/// means two customers hold receipts claiming to be the same bill.
void main() {
  group('OfflineBillNumberMinter', () {
    final day = DateTime(2026, 7, 31, 14, 30);

    test('produces B<yyyymmdd>-<device>-<seq>', () {
      final minter = OfflineBillNumberMinter(deviceCode: 'D1', today: day);
      expect(minter.next(now: day), 'B20260731-D1-001');
      expect(minter.next(now: day), 'B20260731-D1-002');
      expect(minter.next(now: day), 'B20260731-D1-003');
    });

    test('pads the sequence to three digits, then grows past it', () {
      final minter =
          OfflineBillNumberMinter(deviceCode: 'D1', initialSequence: 998, today: day);
      expect(minter.next(now: day), 'B20260731-D1-999');
      // A very busy day must keep counting rather than wrapping to 000.
      expect(minter.next(now: day), 'B20260731-D1-1000');
    });

    test('two devices on the same day never collide', () {
      final d1 = OfflineBillNumberMinter(deviceCode: 'D1', today: day);
      final d2 = OfflineBillNumberMinter(deviceCode: 'D2', today: day);
      final issued = <String>{};
      for (var i = 0; i < 50; i++) {
        expect(issued.add(d1.next(now: day)), isTrue);
        expect(issued.add(d2.next(now: day)), isTrue);
      }
      expect(issued.length, 100);
    });

    test('sequence restarts at 001 after midnight', () {
      final minter = OfflineBillNumberMinter(deviceCode: 'D1', today: day);
      expect(minter.next(now: day), 'B20260731-D1-001');
      expect(minter.next(now: day), 'B20260731-D1-002');

      // A station left running overnight must not carry yesterday's counter.
      final nextDay = DateTime(2026, 8, 1, 9, 0);
      expect(minter.next(now: nextDay), 'B20260801-D1-001');
    });

    test('month and day are zero-padded', () {
      final jan5 = DateTime(2026, 1, 5, 10, 0);
      final minter = OfflineBillNumberMinter(deviceCode: 'D1', today: jan5);
      expect(minter.next(now: jan5), 'B20260105-D1-001');
    });

    test('resume continues from the last number issued today', () {
      // The crash-recovery path: reissuing a printed number is the worst case.
      final minter = OfflineBillNumberMinter.resume(
        deviceCode: 'D1',
        lastBillNumber: 'B20260731-D1-047',
        today: day,
      );
      expect(minter.currentSequence, 47);
      expect(minter.next(now: day), 'B20260731-D1-048');
    });

    test('resume from a previous day starts fresh', () {
      final minter = OfflineBillNumberMinter.resume(
        deviceCode: 'D1',
        lastBillNumber: 'B20260730-D1-112',
        today: day,
      );
      expect(minter.currentSequence, 0);
      expect(minter.next(now: day), 'B20260731-D1-001');
    });

    test('resume from another device\'s number does not adopt its counter', () {
      final minter = OfflineBillNumberMinter.resume(
        deviceCode: 'D1',
        lastBillNumber: 'B20260731-D2-500',
        today: day,
      );
      expect(minter.currentSequence, 0);
      expect(minter.next(now: day), 'B20260731-D1-001');
    });

    test('resume tolerates null and malformed input', () {
      for (final bad in [null, '', 'garbage', 'B20260731-D1-', 'B-D1-001']) {
        final minter = OfflineBillNumberMinter.resume(
          deviceCode: 'D1',
          lastBillNumber: bad,
          today: day,
        );
        expect(minter.next(now: day), 'B20260731-D1-001',
            reason: 'input: $bad');
      }
    });

    test('format is a pure function', () {
      expect(
        OfflineBillNumberMinter.format(day: '20260731', deviceCode: 'D9', sequence: 7),
        'B20260731-D9-007',
      );
    });

    test('every number in a long session is unique', () {
      final minter = OfflineBillNumberMinter(deviceCode: 'DX', today: day);
      final seen = <String>{};
      for (var i = 0; i < 1000; i++) {
        expect(seen.add(minter.next(now: day)), isTrue, reason: 'duplicate at $i');
      }
    });

    test('numbers sort lexically in issue order', () {
      // The server relies on lexical ordering to find the latest bill number
      // (see generateBillNumber in frontend/lib/order-utils.ts), so the format
      // must not break that within a padded range.
      final minter = OfflineBillNumberMinter(deviceCode: 'D1', today: day);
      final issued = List.generate(100, (_) => minter.next(now: day));
      final sorted = [...issued]..sort();
      expect(sorted, issued);
    });
  });
}
