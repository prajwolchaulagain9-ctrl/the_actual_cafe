import 'package:decimal/decimal.dart';
import 'package:meta/meta.dart';

import '../money/money.dart';
import 'enums.dart';
import 'json.dart';
import 'receipt.dart';

/// A line on an order. Mirrors the `order_items` table.
@immutable
class OrderItem {
  const OrderItem({
    required this.id,
    required this.menuItemId,
    required this.quantity,
    required this.unitPrice,
    required this.subtotal,
    required this.status,
    this.specialInstructions,
    this.nameEn,
    this.nameNe,
    this.imageUrl,
  });

  final String id;
  final String menuItemId;
  final int quantity;
  final Decimal unitPrice;
  final Decimal subtotal;
  final OrderItemStatus status;
  final String? specialInstructions;

  /// Denormalised from the joined `menu_item` relation when the API includes it.
  final String? nameEn;
  final String? nameNe;
  final String? imageUrl;

  String get displayName => nameEn ?? 'Item';

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    // The API returns the item either nested under `menu_item` (list/detail
    // routes) or flattened (print payload). Support both so one model serves.
    final menuItem = json.mapOrNull('menu_item');
    return OrderItem(
      id: json.str('id'),
      menuItemId: json.str('menu_item_id'),
      quantity: json.intVal('quantity'),
      unitPrice: json.money('unit_price'),
      subtotal: json.money('subtotal'),
      status: OrderItemStatus.fromWire(json.strOrNull('status')),
      specialInstructions: json.strOrNull('special_instructions'),
      nameEn: menuItem?.strOrNull('name_en') ?? json.strOrNull('name_en'),
      nameNe: menuItem?.strOrNull('name_ne') ?? json.strOrNull('name_ne'),
      imageUrl: menuItem?.strOrNull('image_url') ?? json.strOrNull('image_url'),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'menu_item_id': menuItemId,
        'quantity': quantity,
        'unit_price': unitPrice.toString(),
        'subtotal': subtotal.toString(),
        'status': status.wire,
        if (specialInstructions != null)
          'special_instructions': specialInstructions,
      };
}

/// A customer order. Mirrors the `orders` table.
@immutable
class Order {
  const Order({
    required this.id,
    required this.cafeId,
    required this.status,
    required this.orderType,
    required this.subtotal,
    required this.vatAmount,
    required this.discountAmount,
    required this.loyaltyDiscountAmount,
    required this.grandTotal,
    required this.paymentStatus,
    required this.items,
    required this.createdAt,
    this.tableId,
    this.tableName,
    this.waiterId,
    this.waiterName,
    this.customerUserId,
    this.customerName,
    this.customerPhone,
    this.paymentMethod,
    this.billNumber,
    this.notes,
    this.kitchenNotes,
    this.loyaltyPointsEarned = 0,
    this.loyaltyPointsRedeemed = 0,
    this.billedAt,
    this.updatedAt,
    this.clientOrderId,
  });

  final String id;
  final String cafeId;
  final OrderStatus status;
  final OrderType orderType;
  final Decimal subtotal;
  final Decimal vatAmount;
  final Decimal discountAmount;
  final Decimal loyaltyDiscountAmount;
  final Decimal grandTotal;
  final PaymentStatus paymentStatus;
  final List<OrderItem> items;
  final DateTime createdAt;

  final String? tableId;
  final String? tableName;
  final String? waiterId;
  final String? waiterName;
  final String? customerUserId;
  final String? customerName;
  final String? customerPhone;
  final PaymentMethod? paymentMethod;
  final String? billNumber;
  final String? notes;
  final String? kitchenNotes;
  final int loyaltyPointsEarned;
  final int loyaltyPointsRedeemed;
  final DateTime? billedAt;
  final DateTime? updatedAt;

  /// Idempotency key set by an offline client. Present on locally-created
  /// orders so a retry cannot produce a duplicate; see Phase 0.2.
  final String? clientOrderId;

  bool get isPaid => paymentStatus == PaymentStatus.paid;
  bool get isActive => !status.isTerminal;

  int get itemCount => items.fold(0, (sum, i) => sum + i.quantity);

  /// What the receipt header shows when there is no table (takeaway).
  String get tableLabel => tableName ?? 'Takeaway';

  /// Falls back to a short id when the bill has not been numbered yet, matching
  /// the web app's behaviour in `billPrint.ts`.
  String get displayBillNumber =>
      billNumber ??
      (id.length >= 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase());

  factory Order.fromJson(Map<String, dynamic> json) {
    final table = json.mapOrNull('table');
    final waiter = json.mapOrNull('waiter');
    final customer = json.mapOrNull('customer_user');

    return Order(
      id: json.str('id'),
      cafeId: json.str('cafe_id'),
      status: OrderStatus.fromWire(json.strOrNull('status')),
      orderType: OrderType.fromWire(json.strOrNull('order_type')),
      subtotal: json.money('subtotal'),
      vatAmount: json.money('vat_amount'),
      discountAmount: json.money('discount_amount'),
      loyaltyDiscountAmount: json.money('loyalty_discount_amount'),
      grandTotal: json.money('grand_total'),
      paymentStatus: PaymentStatus.fromWire(json.strOrNull('payment_status')),
      items: json.listOf('items', OrderItem.fromJson),
      createdAt: json.date('created_at'),
      tableId: json.strOrNull('table_id'),
      tableName: table?.strOrNull('name') ?? json.strOrNull('table_name'),
      waiterId: json.strOrNull('waiter_id'),
      waiterName: waiter?.strOrNull('name'),
      customerUserId: json.strOrNull('customer_user_id'),
      customerName: customer?.strOrNull('name'),
      customerPhone:
          json.strOrNull('customer_phone') ?? customer?.strOrNull('phone'),
      paymentMethod:
          PaymentMethod.fromWireOrNull(json.strOrNull('payment_method')),
      billNumber: json.strOrNull('bill_number'),
      notes: json.strOrNull('notes'),
      kitchenNotes: json.strOrNull('kitchen_notes'),
      loyaltyPointsEarned: json.intVal('loyalty_points_earned'),
      loyaltyPointsRedeemed: json.intVal('loyalty_points_redeemed'),
      billedAt: json.dateOrNull('billed_at'),
      updatedAt: json.dateOrNull('updated_at'),
      clientOrderId: json.strOrNull('client_order_id'),
    );
  }
}

/// A menu item. Mirrors `menu_items`.
@immutable
class MenuItem {
  const MenuItem({
    required this.id,
    required this.categoryId,
    required this.nameEn,
    required this.nameNe,
    required this.price,
    required this.isAvailable,
    this.descriptionEn,
    this.descriptionNe,
    this.imageUrl,
    this.isFeatured = false,
    this.isTodaysSpecial = false,
    this.specialNote,
    this.specialDiscountType,
    this.specialDiscountValue,
    this.preparationTimeMins = 10,
  });

  final String id;
  final String categoryId;
  final String nameEn;
  final String nameNe;
  final Decimal price;
  final bool isAvailable;
  final String? descriptionEn;
  final String? descriptionNe;
  final String? imageUrl;
  final bool isFeatured;
  final bool isTodaysSpecial;
  final String? specialNote;
  final String? specialDiscountType;
  final Decimal? specialDiscountValue;
  final int preparationTimeMins;

  /// The price actually charged, after any active special. Delegates to the
  /// shared implementation so POS, cart and receipt all agree.
  Decimal get effectivePrice => Money.effectivePrice(
        price: price,
        isTodaysSpecial: isTodaysSpecial,
        discountType: specialDiscountType,
        discountValue: specialDiscountValue,
      );

  bool get isDiscounted => effectivePrice < price;

  factory MenuItem.fromJson(Map<String, dynamic> json) => MenuItem(
        id: json.str('id'),
        categoryId: json.str('category_id'),
        nameEn: json.str('name_en'),
        nameNe: json.str('name_ne'),
        price: json.money('price'),
        isAvailable: json.boolVal('is_available', fallback: true),
        descriptionEn: json.strOrNull('description_en'),
        descriptionNe: json.strOrNull('description_ne'),
        imageUrl: json.strOrNull('image_url'),
        isFeatured: json.boolVal('is_featured'),
        isTodaysSpecial: json.boolVal('is_todays_special'),
        specialNote: json.strOrNull('special_note'),
        specialDiscountType: json.strOrNull('special_discount_type'),
        specialDiscountValue: json.moneyOrNull('special_discount_value'),
        preparationTimeMins: json.intVal('preparation_time_mins', 10),
      );
}

/// A menu category. Mirrors `categories`.
@immutable
class Category {
  const Category({
    required this.id,
    required this.nameEn,
    required this.nameNe,
    required this.sortOrder,
    required this.isActive,
  });

  final String id;
  final String nameEn;
  final String nameNe;
  final int sortOrder;
  final bool isActive;

  factory Category.fromJson(Map<String, dynamic> json) => Category(
        id: json.str('id'),
        nameEn: json.str('name_en'),
        nameNe: json.str('name_ne'),
        sortOrder: json.intVal('sort_order'),
        isActive: json.boolVal('is_active', fallback: true),
      );
}

/// A physical table. Mirrors `tables`.
@immutable
class CafeTable {
  const CafeTable({
    required this.id,
    required this.name,
    required this.capacity,
    required this.status,
    required this.qrToken,
    this.floor,
    this.assignedStaffId,
    this.assignedStaffName,
  });

  final String id;
  final String name;
  final int capacity;
  final TableStatus status;
  final String qrToken;
  final String? floor;
  final String? assignedStaffId;
  final String? assignedStaffName;

  bool get isFree => status == TableStatus.available;

  factory CafeTable.fromJson(Map<String, dynamic> json) {
    final staff = json.mapOrNull('assigned_staff');
    return CafeTable(
      id: json.str('id'),
      name: json.str('name'),
      capacity: json.intVal('capacity'),
      status: TableStatus.fromWire(json.strOrNull('status')),
      qrToken: json.str('qr_token'),
      floor: json.strOrNull('floor'),
      assignedStaffId: json.strOrNull('assigned_staff_id'),
      assignedStaffName: staff?.strOrNull('name'),
    );
  }
}

/// A CRM customer record. Mirrors `customers`.
@immutable
class Customer {
  const Customer({
    required this.id,
    required this.phone,
    required this.loyaltyPoints,
    required this.khataBalance,
    required this.totalVisits,
    required this.totalSpent,
    this.name,
    this.email,
    this.userId,
    this.crmNote,
    this.khataCreditLimit,
    this.createdAt,
  });

  final String id;
  final String phone;
  final int loyaltyPoints;
  final Decimal khataBalance;
  final int totalVisits;
  final Decimal totalSpent;
  final String? name;
  final String? email;
  final String? userId;
  final String? crmNote;
  final DateTime? createdAt;

  /// Maximum khata this customer may owe at once.
  ///
  /// NULL means no limit is configured — NOT a limit of zero. Collapsing the two
  /// would refuse credit to every customer an owner has not yet configured,
  /// which is all of them until someone does the work. `Decimal.zero` is a real
  /// value meaning "no credit allowed".
  final Decimal? khataCreditLimit;

  String get displayName => name ?? phone;
  bool get owesMoney => khataBalance > Decimal.zero;

  /// Credit still available, or null when no limit is set.
  ///
  /// Clamped at zero: a balance already over the limit (set retroactively, or
  /// raised then lowered) has no available credit, not negative credit.
  Decimal? get khataCreditAvailable {
    final limit = khataCreditLimit;
    if (limit == null) return null;
    final remaining = limit - khataBalance;
    return remaining < Decimal.zero ? Decimal.zero : remaining;
  }

  /// Whether charging [amount] to khata would breach the configured limit.
  ///
  /// Mirrors the server guard in `frontend/app/api/orders/[id]/pay/route.ts`.
  /// This is an early warning for the cashier, not the authority — the server
  /// re-checks, and an offline till may be working from a stale balance.
  bool khataChargeWouldExceedLimit(Decimal amount) {
    final limit = khataCreditLimit;
    if (limit == null) return false;
    return khataBalance + amount > limit;
  }

  factory Customer.fromJson(Map<String, dynamic> json) => Customer(
        id: json.str('id'),
        phone: json.str('phone'),
        loyaltyPoints: json.intVal('loyalty_points'),
        khataBalance: json.money('khata_balance'),
        totalVisits: json.intVal('total_visits'),
        totalSpent: json.money('total_spent'),
        name: json.strOrNull('name'),
        email: json.strOrNull('email'),
        userId: json.strOrNull('user_id'),
        crmNote: json.strOrNull('crm_note'),
        // `moneyOrNull`, not `money`: the latter turns a missing key into zero,
        // i.e. "no credit allowed" — the opposite of "no limit configured".
        khataCreditLimit: json.moneyOrNull('khata_credit_limit'),
        createdAt: json.dateOrNull('created_at'),
      );
}

/// The authenticated user. Mirrors the `/auth/me` response.
@immutable
class AuthUser {
  const AuthUser({
    required this.id,
    required this.name,
    required this.role,
    this.email,
    this.cafeId,
    this.phone,
    this.staffId,
    this.canViewAnalytics = false,
    this.forcePasswordChange = false,
  });

  final String id;
  final String name;
  final UserRole role;
  final String? email;
  final String? cafeId;
  final String? phone;
  final String? staffId;
  final bool canViewAnalytics;
  final bool forcePasswordChange;

  factory AuthUser.fromJson(Map<String, dynamic> json) => AuthUser(
        id: json.str('id'),
        name: json.str('name'),
        role: UserRole.fromWire(json.strOrNull('role')),
        email: json.strOrNull('email'),
        cafeId: json.strOrNull('cafe_id'),
        phone: json.strOrNull('phone'),
        staffId: json.strOrNull('staff_id'),
        canViewAnalytics: json.boolVal('can_view_analytics'),
        forcePasswordChange: json.boolVal('force_password_change'),
      );
}

/// Cafe branding and tax configuration. Mirrors `cafe_settings`.
@immutable
class CafeSettings implements CafeSettingsLike {
  const CafeSettings({
    required this.cafeId,
    required this.cafeName,
    required this.vatPercentage,
    required this.currency,
    required this.timezone,
    this.cafeNameNe,
    this.address,
    this.phone,
    this.email,
    this.panNumber,
    this.logoUrl,
    this.receiptFooterEn,
    this.receiptFooterNe,
  });

  final String cafeId;
  @override
  final String cafeName;
  @override
  final Decimal vatPercentage;
  @override
  final String currency;
  @override
  final String timezone;
  final String? cafeNameNe;
  @override
  final String? address;
  @override
  final String? phone;
  final String? email;
  @override
  final String? panNumber;
  final String? logoUrl;
  @override
  final String? receiptFooterEn;
  final String? receiptFooterNe;

  /// Cafes below the VAT threshold run at 0% and must not print a tax line.
  bool get chargesVat => vatPercentage > Decimal.zero;

  factory CafeSettings.fromJson(Map<String, dynamic> json) => CafeSettings(
        cafeId: json.str('cafe_id'),
        cafeName: json.str('cafe_name'),
        vatPercentage: json['vat_percentage'] == null
            ? Decimal.fromInt(13)
            : json.money('vat_percentage'),
        currency: json.str('currency', 'NPR'),
        timezone: json.str('timezone', 'Asia/Kathmandu'),
        cafeNameNe: json.strOrNull('cafe_name_ne'),
        address: json.strOrNull('address'),
        phone: json.strOrNull('phone'),
        email: json.strOrNull('email'),
        panNumber: json.strOrNull('pan_number'),
        logoUrl: json.strOrNull('logo_url'),
        receiptFooterEn: json.strOrNull('receipt_footer_en'),
        receiptFooterNe: json.strOrNull('receipt_footer_ne'),
      );
}

/// A staff alert. Mirrors `notifications`.
@immutable
class AppNotification {
  const AppNotification({
    required this.id,
    required this.eventType,
    required this.title,
    required this.message,
    required this.status,
    required this.createdAt,
    this.orderId,
    this.recipientRole,
    this.recipientUserId,
    this.escalated = false,
    this.readAt,
    this.acknowledgedAt,
    this.acknowledgedByUserId,
    this.acknowledgedByName,
  });

  final String id;
  final String eventType;
  final String title;
  final String message;
  final NotificationStatus status;
  final DateTime createdAt;
  final String? orderId;
  final NotificationRecipientRole? recipientRole;
  final String? recipientUserId;
  final bool escalated;
  final DateTime? readAt;
  final DateTime? acknowledgedAt;
  final String? acknowledgedByUserId;
  final String? acknowledgedByName;

  bool get needsAcknowledgement => status != NotificationStatus.acknowledged;

  /// Call-waiter alerts are the loudest class and bypass Do Not Disturb on
  /// mobile; see the notification-channel taxonomy in the Phase 3 plan.
  bool get isUrgent => eventType.contains('call_waiter');

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    final acknowledgedBy = json.mapOrNull('acknowledged_by_user');
    return AppNotification(
      id: json.str('id'),
      eventType: json.str('event_type'),
      title: json.str('title'),
      message: json.str('message'),
      status: NotificationStatus.fromWire(json.strOrNull('status')),
      createdAt: json.date('created_at'),
      orderId: json.strOrNull('order_id'),
      recipientRole: json['recipient_role'] == null
          ? null
          : NotificationRecipientRole.fromWire(
              json.strOrNull('recipient_role')),
      recipientUserId: json.strOrNull('recipient_user_id'),
      escalated: json.boolVal('escalated'),
      readAt: json.dateOrNull('read_at'),
      acknowledgedAt: json.dateOrNull('acknowledged_at'),
      acknowledgedByUserId: json.strOrNull('acknowledged_by_user_id') ??
          acknowledgedBy?.strOrNull('id'),
      acknowledgedByName: acknowledgedBy?.strOrNull('name'),
    );
  }
}

/// One row in the till's bill list. Mirrors an entry of `latest_orders` from
/// `/staff/shift-summary`.
///
/// Deliberately thinner than [Order]: the shift endpoint returns a projection,
/// not the full order with items, and parsing it as an [Order] would fabricate
/// empty item lists that look like real data.
class ShiftOrderRow {
  const ShiftOrderRow({
    required this.id,
    required this.createdAt,
    required this.grandTotal,
    required this.status,
    required this.paymentStatus,
    required this.itemCount,
  });

  final String id;
  final DateTime createdAt;
  final Decimal grandTotal;
  final OrderStatus status;
  final PaymentStatus paymentStatus;
  final int itemCount;

  bool get isPaid => paymentStatus == PaymentStatus.paid;

  factory ShiftOrderRow.fromJson(Map<String, dynamic> json) => ShiftOrderRow(
        id: json.str('id'),
        createdAt: json.date('created_at'),
        grandTotal: json.money('grand_total'),
        status: OrderStatus.fromWire(json.strOrNull('status')),
        paymentStatus: PaymentStatus.fromWire(json.strOrNull('payment_status')),
        itemCount: json.intVal('item_count'),
      );
}

/// A shift handoff note. Mirrors an entry of `notes` from
/// `/staff/shift-summary`, which reads them from `handoff_note` notifications.
class HandoffNote {
  const HandoffNote({
    required this.note,
    required this.createdAt,
    this.actorName,
    this.actorRole,
  });

  final String note;
  final DateTime createdAt;
  final String? actorName;
  final String? actorRole;

  factory HandoffNote.fromJson(Map<String, dynamic> json) => HandoffNote(
        note: json.str('note'),
        createdAt: json.date('created_at'),
        actorName: json.strOrNull('actor_name'),
        actorRole: json.strOrNull('actor_role'),
      );
}

/// The current shift as the server sees it. Mirrors `/staff/shift-summary`,
/// which is what the web `/staff/dashboard` renders.
///
/// The window is the server's calendar day, not a cashier-opened shift: there
/// is no shift-open/close concept in the schema, so this must not be presented
/// as a till reconciliation.
class ShiftSummary {
  const ShiftSummary({
    required this.todayOrders,
    required this.completedOrders,
    required this.pendingOrders,
    required this.readyOrders,
    required this.preparingOrders,
    required this.todayRevenue,
    required this.averageTicket,
    required this.latestOrders,
    required this.notes,
  });

  final int todayOrders;
  final int completedOrders;
  final int pendingOrders;
  final int readyOrders;
  final int preparingOrders;
  final Decimal todayRevenue;
  final Decimal averageTicket;
  final List<ShiftOrderRow> latestOrders;
  final List<HandoffNote> notes;

  /// The empty shift, used before the first fetch and when the station is
  /// offline. Zeroes are honest here: the server is the only authority on the
  /// day's totals, and a stale figure on screen is worse than none.
  static final empty = ShiftSummary(
    todayOrders: 0,
    completedOrders: 0,
    pendingOrders: 0,
    readyOrders: 0,
    preparingOrders: 0,
    todayRevenue: Decimal.zero,
    averageTicket: Decimal.zero,
    latestOrders: const [],
    notes: const [],
  );

  factory ShiftSummary.fromJson(Map<String, dynamic> json) => ShiftSummary(
        todayOrders: json.intVal('today_orders'),
        completedOrders: json.intVal('completed_orders'),
        pendingOrders: json.intVal('pending_orders'),
        readyOrders: json.intVal('ready_orders'),
        preparingOrders: json.intVal('preparing_orders'),
        todayRevenue: json.money('today_revenue'),
        averageTicket: json.money('average_ticket'),
        latestOrders: json.listOf('latest_orders', ShiftOrderRow.fromJson),
        notes: json.listOf('notes', HandoffNote.fromJson),
      );
}
