/// Enums mirroring the Prisma schema in `frontend/prisma/schema.prisma`.
///
/// Every [wire] value must match the Prisma enum member exactly — these strings
/// cross the network. Prisma emits snake_case (`kitchen_staff`, `dine_in`), so
/// Dart's camelCase names are decoupled from the wire format deliberately.
/// `test/enums_test.dart` asserts every value round-trips.
library;

/// Decodes a wire string into an enum value, falling back rather than throwing.
///
/// A server that gains a new enum member must not crash older app builds in the
/// middle of a service — an unknown status renders as "unknown" instead.
T _decode<T>(
  Iterable<T> values,
  String Function(T) wireOf,
  String? raw,
  T fallback,
) {
  if (raw == null) return fallback;
  for (final v in values) {
    if (wireOf(v) == raw) return v;
  }
  return fallback;
}

enum UserRole {
  platformAdmin('platform_admin'),
  cafeOwner('cafe_owner'),
  branchAdmin('branch_admin'),
  admin('admin'),
  staff('staff'),
  waiter('waiter'),
  kitchenStaff('kitchen_staff'),
  cashier('cashier'),
  customer('customer'),
  unknown('unknown');

  const UserRole(this.wire);
  final String wire;

  static UserRole fromWire(String? raw) =>
      _decode(UserRole.values, (v) => v.wire, raw, UserRole.unknown);

  /// Mirrors `STAFF_ROLES` in `frontend/lib/money.ts`.
  bool get isStaff => const {
        UserRole.platformAdmin, UserRole.cafeOwner, UserRole.branchAdmin,
        UserRole.admin, UserRole.staff, UserRole.waiter, UserRole.kitchenStaff,
        UserRole.cashier,
      }.contains(this);

  /// Mirrors `CAFE_MANAGER_ROLES`.
  bool get isCafeManager => const {
        UserRole.platformAdmin, UserRole.cafeOwner, UserRole.branchAdmin,
        UserRole.admin,
      }.contains(this);

  bool get isCustomer => this == UserRole.customer;
}

enum OrderStatus {
  pending('pending'),
  confirmed('confirmed'),
  preparing('preparing'),
  ready('ready'),
  served('served'),
  billed('billed'),
  completed('completed'),
  cancelled('cancelled'),
  unknown('unknown');

  const OrderStatus(this.wire);
  final String wire;

  static OrderStatus fromWire(String? raw) =>
      _decode(OrderStatus.values, (v) => v.wire, raw, OrderStatus.unknown);

  bool get isTerminal =>
      this == OrderStatus.completed || this == OrderStatus.cancelled;

  /// Mirrors `VALID_STATUS_TRANSITIONS` in `frontend/lib/money.ts`. Used to grey
  /// out impossible actions in the UI; the server still enforces the real rule.
  bool canTransitionTo(OrderStatus next) {
    const graph = <OrderStatus, Set<OrderStatus>>{
      OrderStatus.pending: {OrderStatus.confirmed, OrderStatus.cancelled},
      OrderStatus.confirmed: {OrderStatus.preparing, OrderStatus.cancelled},
      OrderStatus.preparing: {OrderStatus.ready, OrderStatus.cancelled},
      OrderStatus.ready: {OrderStatus.served, OrderStatus.cancelled},
      OrderStatus.served: {OrderStatus.billed, OrderStatus.cancelled},
      OrderStatus.billed: {OrderStatus.completed, OrderStatus.cancelled},
      OrderStatus.completed: <OrderStatus>{},
      OrderStatus.cancelled: <OrderStatus>{},
    };
    return graph[this]?.contains(next) ?? false;
  }
}

enum OrderType {
  dineIn('dine_in'),
  takeaway('takeaway'),
  unknown('unknown');

  const OrderType(this.wire);
  final String wire;

  static OrderType fromWire(String? raw) =>
      _decode(OrderType.values, (v) => v.wire, raw, OrderType.unknown);
}

enum PaymentMethod {
  cash('cash'),
  card('card'),
  esewa('esewa'),
  khalti('khalti'),
  khata('khata'),
  bank('bank'),
  unknown('unknown');

  const PaymentMethod(this.wire);
  final String wire;

  static PaymentMethod? fromWireOrNull(String? raw) =>
      raw == null ? null : PaymentMethod.fromWire(raw);

  static PaymentMethod fromWire(String? raw) =>
      _decode(PaymentMethod.values, (v) => v.wire, raw, PaymentMethod.unknown);

  /// Whether this method can be settled with no connectivity.
  ///
  /// All six methods are permitted offline. Staff carry mobile data, and a
  /// customer paying by eSewa or bank transfer completes that payment on their
  /// own phone — the cafe app only records which method was used. Nothing in
  /// the backend calls a payment gateway (grep `esewa` in `frontend/app/api`:
  /// the only hits are storing the merchant id in settings), so there is no
  /// confirmation step for offline mode to miss.
  ///
  /// Khata is the one method that mutates server-held state on settle: the pay
  /// route writes a `khata_transaction` and increments `customer.khata_balance`.
  /// That is safe to replay only because `client_payment_id` makes settlement
  /// idempotent (Phase 0.2) — see [offlineCaution] for what still needs care.
  bool get isOfflineSafe => true;

  /// Whether settling offline carries a risk the cashier should understand.
  ///
  /// Not a block — an explanation. Khata increments a running balance the
  /// device may have a stale copy of, so a customer could exceed a credit limit
  /// the cashier cannot see until sync. The money is still recorded correctly;
  /// what is stale is the *balance shown at the till*.
  bool get offlineCaution => this == PaymentMethod.khata;
}

enum PaymentStatus {
  unpaid('unpaid'),
  paid('paid'),
  partial('partial'),
  unknown('unknown');

  const PaymentStatus(this.wire);
  final String wire;

  static PaymentStatus fromWire(String? raw) =>
      _decode(PaymentStatus.values, (v) => v.wire, raw, PaymentStatus.unknown);
}

enum OrderItemStatus {
  pending('pending'),
  preparing('preparing'),
  ready('ready'),
  served('served'),
  unknown('unknown');

  const OrderItemStatus(this.wire);
  final String wire;

  static OrderItemStatus fromWire(String? raw) => _decode(
      OrderItemStatus.values, (v) => v.wire, raw, OrderItemStatus.unknown);
}

enum TableStatus {
  available('available'),
  occupied('occupied'),
  reserved('reserved'),
  cleaning('cleaning'),
  unknown('unknown');

  const TableStatus(this.wire);
  final String wire;

  static TableStatus fromWire(String? raw) =>
      _decode(TableStatus.values, (v) => v.wire, raw, TableStatus.unknown);
}

enum NotificationStatus {
  pending('pending'),
  delivered('delivered'),
  acknowledged('acknowledged'),
  unknown('unknown');

  const NotificationStatus(this.wire);
  final String wire;

  static NotificationStatus fromWire(String? raw) => _decode(
      NotificationStatus.values,
      (v) => v.wire,
      raw,
      NotificationStatus.unknown);
}

enum NotificationRecipientRole {
  staff('staff'),
  waiter('waiter'),
  kitchenStaff('kitchen_staff'),
  customer('customer'),
  unknown('unknown');

  const NotificationRecipientRole(this.wire);
  final String wire;

  static NotificationRecipientRole fromWire(String? raw) => _decode(
      NotificationRecipientRole.values,
      (v) => v.wire,
      raw,
      NotificationRecipientRole.unknown);
}

enum DiscountType {
  percentage('percentage'),
  flat('flat'),
  unknown('unknown');

  const DiscountType(this.wire);
  final String wire;

  static DiscountType fromWire(String? raw) =>
      _decode(DiscountType.values, (v) => v.wire, raw, DiscountType.unknown);
}

enum KhataTransactionType {
  charge('charge'),
  payment('payment'),
  adjustment('adjustment'),
  unknown('unknown');

  const KhataTransactionType(this.wire);
  final String wire;

  static KhataTransactionType fromWire(String? raw) => _decode(
      KhataTransactionType.values,
      (v) => v.wire,
      raw,
      KhataTransactionType.unknown);
}

enum ExpenseCategory {
  ingredients('ingredients'),
  utilities('utilities'),
  rent('rent'),
  salaries('salaries'),
  delivery('delivery'),
  repairs('repairs'),
  marketing('marketing'),
  miscellaneous('miscellaneous'),
  unknown('unknown');

  const ExpenseCategory(this.wire);
  final String wire;

  static ExpenseCategory fromWire(String? raw) => _decode(
      ExpenseCategory.values, (v) => v.wire, raw, ExpenseCategory.unknown);
}
