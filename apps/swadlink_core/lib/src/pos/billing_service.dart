import 'dart:async';

import '../api/api_exception.dart';
import '../models/enums.dart';
import '../models/models.dart';
import '../offline/bill_number.dart';
import '../offline/outbox.dart';
import '../services/services.dart';
import 'cart.dart';

/// What happened when a bill was settled.
class SettleResult {
  const SettleResult({
    required this.billNumber,
    required this.queued,
    this.order,
    this.warning,
  });

  /// Always present — printed on the customer's receipt whether or not the
  /// server has heard about the sale yet.
  final String billNumber;

  /// True when the sale is sitting in the outbox rather than on the server.
  final bool queued;

  /// The server's order, when online.
  final Order? order;

  /// Non-blocking notice for the cashier (e.g. a possibly stale khata balance).
  final String? warning;
}

/// Creates and settles bills, online or offline.
///
/// The contract this class exists to guarantee: **once a customer has been
/// charged, the sale is never lost.** Any failure that is not clearly a
/// permanent rejection results in a queued mutation rather than an error, and
/// every queued mutation carries an idempotency key so a retry cannot
/// double-charge.
class BillingService {
  BillingService({
    required OrderService orders,
    required OutboxStore outbox,
    required OfflineBillNumberMinter minter,
    required String deviceCode,
    required bool Function() isOnline,
    DateTime Function()? clock,
  })  : _orders = orders,
        _outbox = outbox,
        _minter = minter,
        _factory = OutboxFactory(deviceCode: deviceCode),
        _isOnline = isOnline,
        _now = clock ?? DateTime.now;

  final OrderService _orders;
  final OutboxStore _outbox;
  final OfflineBillNumberMinter _minter;
  final OutboxFactory _factory;
  final bool Function() _isOnline;
  final DateTime Function() _now;

  var _localSeq = 0;
  String _localId(String prefix) => '$prefix-${_now().microsecondsSinceEpoch}-${_localSeq++}';

  /// Sends a cart to the kitchen.
  ///
  /// Offline, the order is queued and a local id is returned so the cashier can
  /// keep working. The same idempotency key is reused on every retry.
  Future<({String orderId, bool queued})> createOrder(Cart cart) async {
    final localId = _localId('ord');
    final entry = _factory.createOrder(
      localId: localId,
      body: cart.toCreateBody(),
      createdAt: _now(),
    );

    if (_isOnline()) {
      try {
        final order = await _orders.create(
          orderType: cart.orderType,
          items: cart.lines
              .map((l) => NewOrderLine(
                    menuItemId: l.item.id,
                    quantity: l.quantity,
                    instructions: l.instructions,
                  ))
              .toList(),
          tableId: cart.tableId,
          notes: cart.notes,
          kitchenNotes: cart.kitchenNotes,
          customerPhone: cart.customer?.phone,
          discountCode: cart.discountCode,
          clientOrderId: entry.idempotencyKey,
        );
        return (orderId: order.id, queued: false);
      } on ApiException catch (e) {
        // A validation failure means the request is wrong and will stay wrong;
        // surface it. Anything else may be transient, so queue rather than lose
        // the order.
        if (!e.isRetryable) rethrow;
      }
    }

    await _outbox.add(entry);
    return (orderId: localId, queued: true);
  }

  /// Settles a bill.
  ///
  /// Mints the bill number locally when offline. That number is printed on the
  /// customer's receipt and sent verbatim on sync, so the paper the customer
  /// holds always matches the database (Phase 0.3).
  Future<SettleResult> settle({
    required String orderId,
    required PaymentMethod method,
    String? customerPhone,
    bool orderIsQueued = false,
  }) async {
    final warning = OfflinePaymentPolicy.warningFor(method);

    // Online, and the order already exists server-side: settle directly and let
    // the server mint the bill number, keeping the existing numbering scheme.
    if (_isOnline() && !orderIsQueued) {
      final localId = _localId('pay');
      final key = _factory
          .settleOrder(
            localId: localId,
            orderId: orderId,
            method: method,
            createdAt: _now(),
          )
          .idempotencyKey;
      try {
        final order = await _orders.pay(
          orderId,
          method: method,
          customerPhone: customerPhone,
          clientPaymentId: key,
        );
        return SettleResult(
          billNumber: order.displayBillNumber,
          queued: false,
          order: order,
          // Online, the balance shown is current, so no stale-khata warning.
          warning: null,
        );
      } on ApiException catch (e) {
        if (!e.isRetryable) rethrow;
        // Fall through and queue: the customer is standing there and the sale
        // must not be lost to a flaky connection.
      }
    }

    // Offline (or the online attempt failed transiently): mint locally, queue,
    // and hand back a bill number to print.
    final localId = _localId('pay');
    final billNumber = _minter.next(now: _now());
    await _outbox.add(_factory.settleOrder(
      localId: localId,
      orderId: orderId,
      method: method,
      createdAt: _now(),
      billNumber: billNumber,
      customerPhone: customerPhone,
    ));

    return SettleResult(
      billNumber: billNumber,
      queued: true,
      warning: warning,
    );
  }

  /// Restores the bill-number sequence after a restart.
  ///
  /// Without this a crashed station reissues numbers it has already printed,
  /// and two customers hold receipts claiming to be the same bill.
  static Future<OfflineBillNumberMinter> resumeMinter({
    required OutboxStore outbox,
    required String deviceCode,
    DateTime? today,
  }) async {
    final last = await outbox.lastBillNumber();
    return OfflineBillNumberMinter.resume(
      deviceCode: deviceCode,
      lastBillNumber: last,
      today: today,
    );
  }
}
