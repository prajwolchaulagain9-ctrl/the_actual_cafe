import '../models/enums.dart';

/// Mints bill numbers on a device with no connectivity.
///
/// Mirrors `generateBillNumber` in `frontend/lib/order-utils.ts`, but produces
/// the device-scoped form `B<yyyymmdd>-<deviceCode>-<seq>`. The device code is
/// what makes two offline stations unable to collide: station D1 and station D2
/// can both mint their 4th bill of the day without coordination.
///
/// The number is printed on the customer's receipt before the server ever sees
/// it, so on sync the server accepts it verbatim rather than re-minting — paper
/// and database must never disagree.
class OfflineBillNumberMinter {
  OfflineBillNumberMinter({
    required this.deviceCode,
    int initialSequence = 0,
    DateTime? today,
  })  : _sequence = initialSequence,
        _day = _dayKey(today ?? DateTime.now());

  /// Short station identifier issued by the server (`billing_devices.device_code`),
  /// e.g. `D1`. Must be unique within a cafe.
  final String deviceCode;

  int _sequence;
  String _day;

  int get currentSequence => _sequence;

  static String _dayKey(DateTime d) {
    final local = d.toLocal();
    final m = local.month.toString().padLeft(2, '0');
    final day = local.day.toString().padLeft(2, '0');
    return '${local.year}$m$day';
  }

  /// Returns the next bill number, rolling the sequence over at midnight.
  String next({DateTime? now}) {
    final key = _dayKey(now ?? DateTime.now());
    if (key != _day) {
      // A station left running overnight must restart at 001 for the new day,
      // otherwise the sequence drifts and the date prefix stops meaning anything.
      _day = key;
      _sequence = 0;
    }
    _sequence += 1;
    return format(day: _day, deviceCode: deviceCode, sequence: _sequence);
  }

  static String format({
    required String day,
    required String deviceCode,
    required int sequence,
  }) =>
      'B$day-$deviceCode-${sequence.toString().padLeft(3, '0')}';

  /// Restores the counter after a restart, given the last number this device
  /// issued. Without this a crashed station would reissue numbers it has
  /// already printed.
  factory OfflineBillNumberMinter.resume({
    required String deviceCode,
    required String? lastBillNumber,
    DateTime? today,
  }) {
    final day = _dayKey(today ?? DateTime.now());
    var seq = 0;
    if (lastBillNumber != null) {
      final prefix = 'B$day-$deviceCode-';
      if (lastBillNumber.startsWith(prefix)) {
        seq = int.tryParse(lastBillNumber.substring(prefix.length)) ?? 0;
      }
      // A number from an earlier day correctly leaves seq at 0.
    }
    return OfflineBillNumberMinter(
      deviceCode: deviceCode,
      initialSequence: seq,
      today: today,
    );
  }
}

/// Offline settlement rules.
///
/// Every payment method is allowed offline. Staff carry mobile data, customers
/// complete wallet and bank payments on their own phones, and the backend never
/// contacts a payment gateway — it only records which method was used. So there
/// is no confirmation step that offline mode could skip.
///
/// Safe replay depends entirely on `client_payment_id` (Phase 0.2): the pay
/// route returns the original settlement instead of applying a second one, so a
/// retried queue entry cannot double-charge khata or double-award loyalty.
/// **Every queued settlement must carry one.**
class OfflinePaymentPolicy {
  const OfflinePaymentPolicy._();

  /// All methods are permitted offline.
  static bool allows(PaymentMethod method) => method.isOfflineSafe;

  static const List<PaymentMethod> allowedOffline = [
    PaymentMethod.cash,
    PaymentMethod.card,
    PaymentMethod.esewa,
    PaymentMethod.khalti,
    PaymentMethod.khata,
    PaymentMethod.bank,
  ];

  /// No method is refused offline, so this is always null. Retained so callers
  /// written against the old policy keep compiling and behave correctly.
  static String? rejectionReason(PaymentMethod method) => null;

  /// A non-blocking warning to show the cashier at settle time.
  ///
  /// Khata is the only method whose correctness depends on state the device may
  /// hold a stale copy of: the running balance. The charge itself records
  /// correctly and syncs fine — but the balance shown at the till was last
  /// refreshed when the device was online, so a customer can go further into
  /// credit than the cashier realises. Worth saying out loud, not worth
  /// blocking a sale over.
  static String? warningFor(PaymentMethod method) {
    if (method == PaymentMethod.khata) {
      return 'Offline: this customer\'s khata balance may be out of date.';
    }
    return null;
  }
}
