import 'package:decimal/decimal.dart';

import '../api/api_client.dart';
import '../models/admin_models.dart';
import '../models/enums.dart';
import '../models/json.dart';
import 'services.dart';

/// A cafe as the platform sees it. Mirrors `/api/platform/cafes`.
class PlatformCafe {
  const PlatformCafe({
    required this.id,
    required this.name,
    required this.slug,
    required this.brandId,
    required this.isActive,
    required this.planTier,
    this.planExpiresAt,
    this.maxTables,
  });

  final String id;
  final String name;
  final String slug;
  final String brandId;
  final bool isActive;
  final String planTier;
  final DateTime? planExpiresAt;
  final int? maxTables;

  /// A lapsed plan still shows as active until someone acts on it, so the
  /// distinction has to be computed rather than read off `is_active`.
  bool isExpired(DateTime now) =>
      planExpiresAt != null && now.isAfter(planExpiresAt!);

  factory PlatformCafe.fromJson(Map<String, dynamic> json) => PlatformCafe(
        id: json.str('id'),
        name: json.str('name'),
        slug: json.str('slug'),
        brandId: json.str('brand_id'),
        isActive: json.boolVal('is_active', fallback: true),
        planTier: json.str('plan_tier', 'trial'),
        planExpiresAt: json.dateOrNull('plan_expires_at'),
        maxTables: json.intOrNull('max_tables'),
      );
}

/// A pending onboarding request. Mirrors `/api/platform/cafe-requests`.
class CafeRequest {
  const CafeRequest({
    required this.id,
    required this.cafeName,
    required this.ownerName,
    required this.ownerEmail,
    required this.status,
    required this.createdAt,
    this.ownerPhone,
    this.location,
    this.tableCount,
    this.requestedPlanTier = 'trial',
    this.notes,
  });

  final String id;
  final String cafeName;
  final String ownerName;
  final String ownerEmail;
  final String status;
  final DateTime createdAt;
  final String? ownerPhone;
  final String? location;
  final int? tableCount;
  final String requestedPlanTier;
  final String? notes;

  bool get isPending => status == 'pending';

  factory CafeRequest.fromJson(Map<String, dynamic> json) => CafeRequest(
        id: json.str('id'),
        cafeName: json.str('cafe_name'),
        ownerName: json.str('owner_name'),
        ownerEmail: json.str('owner_email'),
        status: json.str('status', 'pending'),
        createdAt: json.date('created_at'),
        ownerPhone: json.strOrNull('owner_phone'),
        location: json.strOrNull('location'),
        tableCount: json.intOrNull('table_count'),
        requestedPlanTier: json.str('requested_plan_tier', 'trial'),
        notes: json.strOrNull('notes'),
      );
}

/// A branch in the brand, for the multi-cafe switcher.
class Branch {
  const Branch({
    required this.id,
    required this.name,
    required this.brandId,
    required this.isActive,
  });

  final String id;
  final String name;
  final String brandId;
  final bool isActive;

  factory Branch.fromJson(Map<String, dynamic> json) => Branch(
        id: json.str('id'),
        name: json.str('name'),
        brandId: json.str('brand_id'),
        isActive: json.boolVal('is_active', fallback: true),
      );
}

/// Platform administration. Mirrors `/api/platform/*`.
///
/// Every endpoint here is guarded server-side by `requirePlatformAdmin`; the
/// client-side role checks below only hide what a user cannot use. The server
/// remains the only real authority.
class PlatformService {
  const PlatformService(this._api);
  final ApiClient _api;

  Future<List<PlatformCafe>> cafes() async {
    final rows = await _api.getList('/platform/cafes', envelopeKey: 'cafes');
    return rows.map(PlatformCafe.fromJson).toList(growable: false);
  }

  Future<Map<String, dynamic>> cafeStats(String cafeId) =>
      _api.getJson('/platform/cafes/$cafeId/stats');

  /// Suspends or restores a cafe. The single most consequential action in the
  /// admin surface: toggling off stops a business trading.
  Future<void> toggleCafe(String cafeId) =>
      _api.patchJson('/platform/cafes/$cafeId/toggle');

  Future<void> setCafeLimits(
    String cafeId, {
    int? maxTables,
    String? planTier,
    DateTime? planExpiresAt,
  }) =>
      _api.patchJson('/platform/cafes/$cafeId/limits', body: {
        if (maxTables != null) 'max_tables': maxTables,
        if (planTier != null) 'plan_tier': planTier,
        if (planExpiresAt != null)
          'plan_expires_at': planExpiresAt.toIso8601String(),
      });

  Future<void> rechargeCafe(String cafeId, {required int months}) =>
      _api.postJson('/platform/cafes/$cafeId/recharge', body: {'months': months});

  Future<List<CafeRequest>> cafeRequests({String? status}) async {
    final rows = await _api.getList('/platform/cafe-requests',
        envelopeKey: 'requests',
        query: {if (status != null) 'status': status});
    return rows.map(CafeRequest.fromJson).toList(growable: false);
  }

  Future<void> approveRequest(String id, {String? message}) =>
      _api.postJson('/platform/cafe-requests/$id/approve',
          body: {if (message != null) 'admin_message': message});

  Future<void> rejectRequest(String id, {required String reason}) =>
      _api.postJson('/platform/cafe-requests/$id/reject',
          body: {'admin_message': reason});

  Future<List<Map<String, dynamic>>> users({String? search}) =>
      _api.getList('/platform/users',
          envelopeKey: 'users',
          query: {if (search != null && search.isNotEmpty) 'search': search});

  Future<void> toggleUser(String userId) =>
      _api.patchJson('/platform/users/$userId/toggle');

  /// Cross-cafe analytics — the "monitor every cafe from home" view.
  Future<Map<String, dynamic>> analytics({DateTime? from, DateTime? to}) =>
      _api.getJson('/platform/analytics', query: {
        if (from != null) 'from': from.toIso8601String(),
        if (to != null) 'to': to.toIso8601String(),
      });

  Future<Map<String, dynamic>> summary() => _api.getJson('/platform/summary');

  Future<List<Map<String, dynamic>>> auditLogs({
    String? action,
    String? actorId,
    int limit = 100,
  }) =>
      _api.getList('/platform/audit-logs', envelopeKey: 'logs', query: {
        if (action != null) 'action': action,
        if (actorId != null) 'actor_id': actorId,
        'limit': limit,
      });
}

/// Cafe-level administration. Mirrors `/api/staff`, `/api/inventory`, etc.
class AdminService {
  const AdminService(this._api);
  final ApiClient _api;

  Future<List<Map<String, dynamic>>> staffRaw() =>
      _api.getList('/staff', envelopeKey: 'staff');

  Future<List<StaffMember>> staff() async =>
      (await _api.getList('/staff', envelopeKey: 'staff'))
          .map(StaffMember.fromJson)
          .toList(growable: false);

  Future<StaffMember> createStaff({
    required String username,
    required String password,
  }) async =>
      StaffMember.fromJson((await _api.postJson('/staff', body: {
        'username': username,
        'password': password,
      }))['staff'] as Map<String, dynamic>? ?? const {});

  /// Sends `name`, `phone`, or `is_active`. Role changes go through the
  /// server's single allowed transition and are deliberately not exposed here.
  Future<StaffMember> updateStaff(String id,
      {String? name, String? phone, bool? isActive}) async =>
      StaffMember.fromJson(await _api.putJson('/staff/$id', body: {
        if (name != null) 'name': name,
        if (phone != null) 'phone': phone,
        if (isActive != null) 'is_active': isActive,
      }));

  Future<void> deactivateStaff(String id) =>
      _api.patchJson('/staff/$id/deactivate');

  Future<void> resetStaffPassword(String id) =>
      _api.postJson('/staff/$id/reset-password');

  Future<void> unlockStaff(String id) => _api.patchJson('/staff/$id/unlock');

  Future<StaffMember> toggleStaffAnalytics(
          String id, bool canViewAnalytics) async =>
      StaffMember.fromJson(await _api
          .patchJson('/staff/$id/analytics-permission', body: {
        'can_view_analytics': canViewAnalytics,
      }));

  // ── Inventory ─────────────────────────────────────────────────────────────

  Future<List<InventoryItem>> inventory() async =>
      (await _api.getList('/inventory', envelopeKey: 'items'))
          .map(InventoryItem.fromJson)
          .toList(growable: false);

  Future<InventoryItem> createInventory(Map<String, dynamic> payload) async =>
      InventoryItem.fromJson(await _api.postJson('/inventory', body: payload));

  Future<InventoryItem> updateInventory(
          String id, Map<String, dynamic> payload) async =>
      InventoryItem.fromJson(
          await _api.putJson('/inventory/$id', body: payload));

  Future<InventoryItem> setInventoryStock(String id, Decimal stock) async =>
      InventoryItem.fromJson(await _api
          .patchJson('/inventory/$id/stock', body: {'current_stock': stock.toString()}));

  Future<List<RestockAlert>> restockAlerts() async =>
      (await _api.getList('/reports/restock-alerts', envelopeKey: 'items'))
          .map(RestockAlert.fromJson)
          .toList(growable: false);

  // ── Reviews ───────────────────────────────────────────────────────────────

  Future<List<Review>> reviews({String? status}) async =>
      (await _api.getList('/reviews', envelopeKey: 'reviews', query: {
        if (status != null) 'status': status,
      })).map(Review.fromJson).toList(growable: false);

  Future<void> moderateReview(String id, String status) =>
      _api.patchJson('/reviews/$id/moderation', body: {'status': status});

  Future<void> replyToReview(String id, String reply) =>
      _api.postJson('/reviews/$id/reply', body: {'reply': reply, 'owner_reply': reply});

  // ── Coupons ───────────────────────────────────────────────────────────────

  Future<List<Coupon>> coupons() async =>
      (await _api.getList('/discounts', envelopeKey: 'discounts'))
          .map(Coupon.fromJson)
          .toList(growable: false);

  Future<Coupon> createCoupon(Map<String, dynamic> payload) async =>
      Coupon.fromJson(await _api.postJson('/discounts', body: payload));

  Future<Coupon> updateCoupon(String id, Map<String, dynamic> payload) async =>
      Coupon.fromJson(await _api.patchJson('/discounts/$id', body: payload));

  Future<void> deleteCoupon(String id) => _api.delete('/discounts/$id');

  // ── Loyalty ───────────────────────────────────────────────────────────────

  Future<LoyaltyRule> loyaltyRule() => _api
      .getJson('/loyalty/rules')
      .then((r) => LoyaltyRule.fromJson(r));

  Future<LoyaltyRule> updateLoyaltyRule(Map<String, dynamic> payload) => _api
      .patchJson('/loyalty/rules', body: payload)
      .then((r) => LoyaltyRule.fromJson(r));

  // ── Misc ──────────────────────────────────────────────────────────────────

  Future<List<Map<String, dynamic>>> expenses({DateTime? from, DateTime? to}) =>
      _api.getList('/expenses', envelopeKey: 'expenses', query: {
        if (from != null) 'from': from.toIso8601String(),
        if (to != null) 'to': to.toIso8601String(),
      });

  Future<Map<String, dynamic>> dashboardOverview() =>
      _api.getJson('/cafe/dashboard-overview');
}

/// Switches which cafe a brand-level user is acting on.
///
/// Drives the `X-Branch-Id` header, which the server validates in
/// `resolveBranchId` — a user can only reach branches within their own brand,
/// so a wrong value here is rejected rather than leaking another brand's data.
class BranchSwitcher {
  BranchSwitcher(this._api);
  final ApiClient _api;

  List<Branch> _branches = const [];
  List<Branch> get branches => _branches;

  Future<List<Branch>> load() async {
    final rows = await CafeService(_api).branches();
    _branches = rows.map(Branch.fromJson).toList(growable: false);
    return _branches;
  }

  Future<String?> get activeId => _api.activeBranchId;

  /// Selects a branch. Null returns the user to their own cafe.
  Future<void> select(String? branchId) => _api.setActiveBranch(branchId);

  /// Whether this user should see the switcher at all.
  ///
  /// A single-cafe waiter has nothing to switch between, and showing a control
  /// with one option is noise on a small screen.
  bool isAvailableFor(UserRole role) =>
      (role.isCafeManager || role == UserRole.platformAdmin) &&
      _branches.length > 1;
}

/// What a role may see in the admin surface.
///
/// Mirrors the server guards in `frontend/lib/api-utils.ts`. This hides
/// controls a user cannot use; it is not a security boundary.
class AdminCapabilities {
  const AdminCapabilities(this.role);
  final UserRole role;

  bool get canManagePlatform => role == UserRole.platformAdmin;
  bool get canManageCafe => role.isCafeManager;
  bool get canManageStaff => role.isCafeManager;
  bool get canViewReports => role.isCafeManager;
  bool get canApproveCafeRequests => role == UserRole.platformAdmin;
  bool get canToggleCafes => role == UserRole.platformAdmin;
  bool get canViewAuditLog => role == UserRole.platformAdmin;

  /// Owners see money; floor staff do not.
  bool get canViewRevenue =>
      role == UserRole.cafeOwner ||
      role == UserRole.platformAdmin ||
      role == UserRole.branchAdmin ||
      role == UserRole.admin;

  bool get canUsePos => role.isStaff;
  bool get canSettleBills => role.isStaff;
}
