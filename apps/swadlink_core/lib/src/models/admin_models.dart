import 'package:decimal/decimal.dart';
import 'package:meta/meta.dart';

import '../money/money.dart';
import 'enums.dart';
import 'json.dart';

/// Headline numbers for the dashboard. Mirrors `/reports/platform-summary`.
@immutable
class AdminSummary {
  const AdminSummary({
    required this.totalRevenue,
    required this.totalOrders,
    required this.avgOrderValue,
    required this.paidRevenue,
    required this.customers,
    required this.reviews,
  });

  final Decimal totalRevenue;
  final int totalOrders;
  final Decimal avgOrderValue;
  final Decimal paidRevenue;
  final int customers;
  final int reviews;

  factory AdminSummary.fromJson(Map<String, dynamic> json) => AdminSummary(
        totalRevenue: json.money('total_revenue'),
        totalOrders: json.intVal('total_orders'),
        avgOrderValue: json.money('avg_order_value'),
        paidRevenue: json.money('paid_revenue'),
        customers: json.intVal('customers'),
        reviews: json.intVal('reviews'),
      );
}

/// A row in the hourly order-count chart. Mirrors `/reports/hourly-heatmap`.
@immutable
class HourlyCount {
  const HourlyCount({required this.hour, required this.orders});

  final int hour;
  final int orders;

  factory HourlyCount.fromJson(Map<String, dynamic> json) =>
      HourlyCount(hour: json.intVal('hour'), orders: json.intVal('orders'));
}

/// A point on the revenue trend chart. Mirrors `/reports/daily-trend`.
@immutable
class DailyTrendPoint {
  const DailyTrendPoint({
    required this.day,
    required this.orders,
    required this.revenue,
  });

  final String day;
  final int orders;
  final Decimal revenue;

  factory DailyTrendPoint.fromJson(Map<String, dynamic> json) =>
      DailyTrendPoint(
        day: json.str('day'),
        orders: json.intVal('orders'),
        revenue: json.money('revenue'),
      );
}

/// Staff performance row. Mirrors `/reports/staff`.
@immutable
class StaffReportRow {
  const StaffReportRow({
    required this.orders,
    required this.total,
    this.waiterId,
    this.name,
  });

  final String? waiterId;
  final String? name;
  final int orders;
  final Decimal total;

  factory StaffReportRow.fromJson(Map<String, dynamic> json) =>
      StaffReportRow(
        waiterId: json.strOrNull('waiter_id'),
        name: json.strOrNull('name'),
        orders: json.intVal('orders'),
        total: json.money('total'),
      );
}

/// Payment-method breakdown row. Mirrors `/reports/payments`.
@immutable
class PaymentReportRow {
  const PaymentReportRow({
    required this.orders,
    required this.total,
    this.paymentMethod,
  });

  final String? paymentMethod;
  final int orders;
  final Decimal total;

  factory PaymentReportRow.fromJson(Map<String, dynamic> json) =>
      PaymentReportRow(
        paymentMethod: json.strOrNull('payment_method'),
        orders: json.intVal('orders'),
        total: json.money('total'),
      );
}

/// Item sales row. Mirrors `/reports/items`.
@immutable
class ItemReportRow {
  const ItemReportRow({
    required this.menuItemId,
    required this.nameEn,
    required this.nameNe,
    required this.quantity,
    required this.total,
  });

  final String menuItemId;
  final String nameEn;
  final String nameNe;
  final int quantity;
  final Decimal total;

  factory ItemReportRow.fromJson(Map<String, dynamic> json) => ItemReportRow(
        menuItemId: json.str('menu_item_id'),
        nameEn: json.str('name_en'),
        nameNe: json.str('name_ne'),
        quantity: json.intVal('quantity'),
        total: json.money('total'),
      );
}

/// A staff member. Mirrors `/staff`.
@immutable
class StaffMember {
  const StaffMember({
    required this.id,
    required this.name,
    required this.role,
    required this.isActive,
    this.staffId,
    this.phone,
    this.canViewAnalytics = false,
    this.isLocked = false,
    this.lastLoginAt,
  });

  final String id;
  final String name;
  final UserRole role;
  final bool isActive;
  final String? staffId;
  final String? phone;
  final bool canViewAnalytics;
  final bool isLocked;
  final DateTime? lastLoginAt;

  factory StaffMember.fromJson(Map<String, dynamic> json) => StaffMember(
        id: json.str('id'),
        name: json.str('name'),
        role: UserRole.fromWire(json.strOrNull('role')),
        isActive: json.boolVal('is_active', fallback: true),
        staffId: json.strOrNull('staff_id'),
        phone: json.strOrNull('phone'),
        canViewAnalytics: json.boolVal('can_view_analytics'),
        isLocked: json.boolVal('is_locked'),
        lastLoginAt: json.dateOrNull('last_login_at'),
      );
}

/// A customer review. Mirrors `/reviews`.
@immutable
class Review {
  const Review({
    required this.id,
    required this.rating,
    required this.comment,
    required this.status,
    required this.createdAt,
    this.customerName,
    this.ownerReply,
  });

  final String id;
  final int rating;
  final String comment;
  final String status;
  final DateTime createdAt;
  final String? customerName;
  final String? ownerReply;

  factory Review.fromJson(Map<String, dynamic> json) => Review(
        id: json.str('id'),
        rating: json.intVal('rating'),
        comment: json.str('comment'),
        status: json.str('status', 'pending'),
        createdAt: json.date('created_at'),
        customerName: json.strOrNull('customer_name'),
        ownerReply: json.strOrNull('owner_reply'),
      );
}

/// A coupon. Mirrors `/discounts`.
@immutable
class Coupon {
  const Coupon({
    required this.id,
    required this.code,
    required this.type,
    required this.value,
    required this.minOrder,
    required this.usesCount,
    required this.validFrom,
    required this.validTo,
    required this.isActive,
    this.maxUses,
  });

  final String id;
  final String code;
  final DiscountType type;
  final Decimal value;
  final Decimal minOrder;
  final int usesCount;
  final int? maxUses;
  final DateTime validFrom;
  final DateTime validTo;
  final bool isActive;

  factory Coupon.fromJson(Map<String, dynamic> json) => Coupon(
        id: json.str('id'),
        code: json.str('code'),
        type: DiscountType.fromWire(json.strOrNull('type')),
        value: json.money('value'),
        minOrder: json.money('min_order'),
        usesCount: json.intVal('uses_count'),
        maxUses: json.intOrNull('max_uses'),
        validFrom: json.date('valid_from'),
        validTo: json.date('valid_to'),
        isActive: json.boolVal('is_active', fallback: true),
      );
}

/// The cafe-wide loyalty rule. Mirrors `/loyalty/rules`.
@immutable
class LoyaltyRule {
  const LoyaltyRule({
    required this.id,
    required this.name,
    required this.earnRate,
    required this.redeemRate,
    required this.minimumPoints,
    required this.maxDiscountAmount,
    required this.maxDiscountPercent,
    required this.isActive,
    this.pointsExpireDays,
  });

  final String id;
  final String name;
  final Decimal earnRate;
  final Decimal redeemRate;
  final int minimumPoints;
  final Decimal maxDiscountAmount;
  final Decimal maxDiscountPercent;
  final bool isActive;
  final int? pointsExpireDays;

  factory LoyaltyRule.fromJson(Map<String, dynamic> json) => LoyaltyRule(
        id: json.str('id'),
        name: json.str('name'),
        earnRate: Money.parse(json['earn_rate']),
        redeemRate: Money.parse(json['redeem_rate']),
        minimumPoints: json.intVal('minimum_points'),
        maxDiscountAmount: json.money('max_discount_amount'),
        maxDiscountPercent: json.money('max_discount_percent'),
        pointsExpireDays: json.intOrNull('points_expire_days'),
        isActive: json.boolVal('is_active', fallback: true),
      );
}

/// An inventory row. Mirrors `/inventory`.
@immutable
class InventoryItem {
  const InventoryItem({
    required this.id,
    required this.name,
    required this.unit,
    required this.currentStock,
    required this.minThreshold,
    required this.costPerUnit,
  });

  final String id;
  final String name;
  final String unit;
  final Decimal currentStock;
  final Decimal minThreshold;
  final Decimal costPerUnit;

  bool get isLow => currentStock <= minThreshold;

  factory InventoryItem.fromJson(Map<String, dynamic> json) => InventoryItem(
        id: json.str('id'),
        name: json.str('name'),
        unit: json.str('unit'),
        currentStock: Money.parse(json['current_stock']),
        minThreshold: Money.parse(json['min_threshold']),
        costPerUnit: Money.parse(json['cost_per_unit']),
      );
}

/// The cafe profile used for the plan banner branding. Mirrors `/cafe/profile`.
@immutable
class CafeProfileData {
  const CafeProfileData({
    required this.name,
    this.nameNe,
    this.description,
    this.address,
    this.phone,
    this.email,
    this.logoUrl,
    this.imageUrl,
    this.vatNumber,
    this.planTier = 'trial',
    this.planExpiresAt,
    this.daysRemaining,
    this.maxTables,
  });

  final String name;
  final String? nameNe;
  final String? description;
  final String? address;
  final String? phone;
  final String? email;
  final String? logoUrl;
  final String? imageUrl;
  final String? vatNumber;
  final String planTier;
  final DateTime? planExpiresAt;
  final int? daysRemaining;
  final int? maxTables;

  factory CafeProfileData.fromJson(Map<String, dynamic> json) =>
      CafeProfileData(
        name: json.str('name'),
        nameNe: json.strOrNull('name_ne'),
        description: json.strOrNull('description'),
        address: json.strOrNull('address'),
        phone: json.strOrNull('phone'),
        email: json.strOrNull('email'),
        logoUrl: json.strOrNull('logo_url'),
        imageUrl: json.strOrNull('image_url'),
        vatNumber: json.strOrNull('vat_number') ?? json.strOrNull('pan_number'),
        planTier: json.str('plan_tier', 'trial'),
        planExpiresAt: json.dateOrNull('plan_expires_at'),
        daysRemaining: json.intOrNull('days_remaining'),
        maxTables: json.intOrNull('max_tables'),
      );
}

/// An inventory restock alert. Mirrors `/reports/restock-alerts`.
@immutable
class RestockAlert {
  const RestockAlert({
    required this.inventoryId,
    required this.name,
    required this.unit,
    required this.currentStock,
    required this.minThreshold,
    required this.severity,
    required this.suggestedRestock,
    required this.suggestedAction,
    required this.recentUsageHint,
  });

  final String inventoryId;
  final String name;
  final String unit;
  final Decimal currentStock;
  final Decimal minThreshold;
  final String severity;
  final Decimal suggestedRestock;
  final String suggestedAction;
  final int recentUsageHint;

  factory RestockAlert.fromJson(Map<String, dynamic> json) => RestockAlert(
        inventoryId: json.str('inventory_id'),
        name: json.str('name'),
        unit: json.str('unit'),
        currentStock: Money.parse(json['current_stock']),
        minThreshold: Money.parse(json['min_threshold']),
        severity: json.str('severity', 'low'),
        suggestedRestock: Money.parse(json['suggested_restock']),
        suggestedAction: json.str('suggested_action'),
        recentUsageHint: json.intVal('recent_usage_hint'),
      );
}
