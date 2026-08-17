import 'package:decimal/decimal.dart';
import 'package:meta/meta.dart';

import '../models/enums.dart';
import '../models/models.dart';
import '../money/money.dart';

/// One line in the POS cart.
@immutable
class CartLine {
  const CartLine({
    required this.item,
    required this.quantity,
    this.instructions,
  });

  final MenuItem item;
  final int quantity;
  final String? instructions;

  /// The price actually charged, after any active special. Delegates to the
  /// shared money layer so the cart, the receipt and the server agree.
  Decimal get unitPrice => item.effectivePrice;

  Decimal get lineTotal => Money.round(unitPrice * Decimal.fromInt(quantity));

  CartLine copyWith({int? quantity, String? instructions}) => CartLine(
        item: item,
        quantity: quantity ?? this.quantity,
        instructions: instructions ?? this.instructions,
      );
}

/// The POS cart.
///
/// Immutable: every mutation returns a new cart. That makes the state trivially
/// undoable and impossible to corrupt from two places at once, which matters on
/// a till where a mis-tap during a rush is common.
///
/// All arithmetic goes through [Money], never `double` — a cart is the first
/// place a floating-point error would enter a bill.
@immutable
class Cart {
  const Cart({
    this.lines = const [],
    this.orderType = OrderType.dineIn,
    this.tableId,
    this.tableName,
    this.customer,
    this.customerName,
    this.customerPhone,
    this.notes,
    this.kitchenNotes,
    this.discountCode,
    this.discountAmount,
  });

  final List<CartLine> lines;
  final OrderType orderType;
  final String? tableId;
  final String? tableName;
  final Customer? customer;
  final String? customerName;
  final String? customerPhone;
  final String? notes;
  final String? kitchenNotes;
  final String? discountCode;

  /// A discount validated by the server. Never computed locally: coupon limits
  /// and usage counts live server-side.
  final Decimal? discountAmount;

  /// Rebuilds a cart state from a server order.
  ///
  /// The [menu] is required because a [CartLine] needs a full [MenuItem], whereas
  /// the [Order] only guarantees [OrderItem]s with IDs and snapshotted prices.
  factory Cart.fromOrder(Order order, List<MenuItem> menu) {
    final lines = <CartLine>[];
    for (final oi in order.items) {
      final item = menu.where((m) => m.id == oi.menuItemId).firstOrNull;
      if (item != null) {
        lines.add(CartLine(
          item: item,
          quantity: oi.quantity,
          instructions: oi.specialInstructions,
        ));
      }
    }

    return Cart(
      lines: lines,
      orderType: order.orderType,
      tableId: order.tableId,
      tableName: order.tableName,
      customer: order.customerPhone != null
          ? Customer(
              id: order.customerUserId ?? '',
              phone: order.customerPhone!,
              name: order.customerName,
              loyaltyPoints: 0,
              khataBalance: Decimal.zero,
              totalVisits: 0,
              totalSpent: Decimal.zero,
            )
          : null,
      notes: order.notes,
      kitchenNotes: order.kitchenNotes,
      // We don't restore discountCode/discountAmount here because the POS is
      // taking over the cart and may apply a different discount before settle.
    );
  }

  bool get isEmpty => lines.isEmpty;
  bool get isNotEmpty => lines.isNotEmpty;

  int get itemCount => lines.fold(0, (sum, l) => sum + l.quantity);

  /// Sum of line totals before any discount.
  Decimal get subtotal =>
      Money.round(lines.fold(Decimal.zero, (Decimal a, l) => a + l.lineTotal));

  /// What the customer pays. Clamped at zero so an over-large discount can
  /// never produce a negative bill.
  Decimal get grandTotal {
    final discounted = subtotal - (discountAmount ?? Decimal.zero);
    return discounted < Decimal.zero ? Decimal.zero : Money.round(discounted);
  }

  int quantityOf(String menuItemId) {
    for (final l in lines) {
      if (l.item.id == menuItemId) return l.quantity;
    }
    return 0;
  }

  /// Adds an item, merging with an existing line of the same item.
  ///
  /// Lines with different instructions stay separate: "Momo, no onions" and
  /// "Momo" are different things to a kitchen and must print as two lines.
  Cart add(MenuItem item, {int quantity = 1, String? instructions}) {
    // Silently ignoring an unavailable item would let it reach the kitchen and
    // guarantee a refund later.
    if (!item.isAvailable) return this;
    if (quantity <= 0) return this;

    final next = [...lines];
    final idx = next.indexWhere(
        (l) => l.item.id == item.id && l.instructions == instructions);
    if (idx >= 0) {
      final merged = next[idx].quantity + quantity;
      next[idx] = next[idx].copyWith(quantity: merged.clamp(1, 99));
    } else {
      next.add(CartLine(
        item: item,
        quantity: quantity.clamp(1, 99),
        instructions: instructions,
      ));
    }
    return _copy(lines: next);
  }

  /// Sets an absolute quantity. Zero removes the line.
  Cart setQuantity(String menuItemId, int quantity, {String? instructions}) {
    final next = <CartLine>[];
    for (final l in lines) {
      final matches = l.item.id == menuItemId && l.instructions == instructions;
      if (!matches) {
        next.add(l);
      } else if (quantity > 0) {
        next.add(l.copyWith(quantity: quantity.clamp(1, 99)));
      }
      // quantity <= 0 drops the line.
    }
    return _copy(lines: next);
  }

  Cart remove(String menuItemId, {String? instructions}) =>
      setQuantity(menuItemId, 0, instructions: instructions);

  Cart clear() => Cart(orderType: orderType, tableId: tableId, tableName: tableName);

  Cart withOrderType(OrderType type) {
    // Switching to takeaway must release the table, or the floor plan shows a
    // table occupied by an order that left the building.
    if (type == OrderType.takeaway) {
      return Cart(
        lines: lines,
        orderType: type,
      customer: customer,
      customerName: customerName,
      customerPhone: customerPhone,
        notes: notes,
        kitchenNotes: kitchenNotes,
        discountCode: discountCode,
        discountAmount: discountAmount,
      );
    }
    return _copy(orderType: type);
  }

  Cart withTable(String? id, String? name) =>
      _copy(tableId: id, tableName: name, clearTable: id == null);

  Cart withCustomer(Customer? c) => _copy(customer: c, clearCustomer: c == null);
  Cart withTakeawayCustomer({String? name, String? phone}) => _copy(customerName: name, customerPhone: phone);

  Cart withNotes({String? notes, String? kitchenNotes}) =>
      _copy(notes: notes, kitchenNotes: kitchenNotes);

  Cart withDiscount({String? code, Decimal? amount}) =>
      _copy(discountCode: code, discountAmount: amount, clearDiscount: code == null);

  /// Whether this cart can be sent to the kitchen.
  ///
  /// Returns the reason it cannot, so the UI shows something actionable rather
  /// than a greyed-out button with no explanation.
  String? get blockedReason {
    if (isEmpty) return 'Add at least one item.';
    if (orderType == OrderType.dineIn && (tableId == null || tableId!.isEmpty)) {
      return 'Select a table for dine-in orders.';
    }
    return null;
  }

  bool get canSubmit => blockedReason == null;

  /// The request body for `POST /orders`.
  Map<String, dynamic> toCreateBody() => {
        'order_type': orderType.wire,
        'items': lines
            .map((l) => {
                  'menu_item_id': l.item.id,
                  'quantity': l.quantity,
                  if (l.instructions != null && l.instructions!.isNotEmpty)
                    'special_instructions': l.instructions,
                })
            .toList(),
        if (tableId != null && tableId!.isNotEmpty) 'table_id': tableId,
        if (notes != null && notes!.isNotEmpty) 'notes': notes,
        if (kitchenNotes != null && kitchenNotes!.isNotEmpty)
          'kitchen_notes': kitchenNotes,
        if (customerPhone?.isNotEmpty ?? false) 'customer_phone': customerPhone,
        if (customerName?.isNotEmpty ?? false) 'customer_name': customerName,
        if (customerPhone == null && (customer?.phone.isNotEmpty ?? false)) 'customer_phone': customer!.phone,
        if (discountCode != null && discountCode!.isNotEmpty)
          'discount_code': discountCode,
      };

  Cart _copy({
    List<CartLine>? lines,
    OrderType? orderType,
    String? tableId,
    String? tableName,
    Customer? customer,
    String? customerName,
    String? customerPhone,
    String? notes,
    String? kitchenNotes,
    String? discountCode,
    Decimal? discountAmount,
    bool clearTable = false,
    bool clearCustomer = false,
    bool clearDiscount = false,
  }) =>
      Cart(
        lines: lines ?? this.lines,
        orderType: orderType ?? this.orderType,
        tableId: clearTable ? null : (tableId ?? this.tableId),
        tableName: clearTable ? null : (tableName ?? this.tableName),
        customer: clearCustomer ? null : (customer ?? this.customer),
        customerName: customerName ?? this.customerName,
        customerPhone: customerPhone ?? this.customerPhone,
        notes: notes ?? this.notes,
        kitchenNotes: kitchenNotes ?? this.kitchenNotes,
        discountCode: clearDiscount ? null : (discountCode ?? this.discountCode),
        discountAmount:
            clearDiscount ? null : (discountAmount ?? this.discountAmount),
      );
}

/// Splits a bill evenly, for the "split between N people" flow.
///
/// Delegates to [Money.split] so no paisa is created or destroyed: Rs 100 split
/// three ways is 33.34 + 33.33 + 33.33, and the parts always sum to the total.
class BillSplit {
  const BillSplit({required this.total, required this.ways});

  final Decimal total;
  final int ways;

  List<Decimal> get shares => Money.split(total, ways);

  bool get isValid => ways >= 1 && ways <= 50;

  /// Sanity check for the UI — the shares must always reconstruct the total.
  bool get reconciles =>
      shares.fold(Decimal.zero, (Decimal a, s) => a + s) == Money.round(total);
}
