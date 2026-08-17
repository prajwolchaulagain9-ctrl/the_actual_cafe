import '../api/api_client.dart';
import '../models/admin_models.dart';
import '../models/enums.dart';
import '../models/models.dart';

/// Login, session and identity. Mirrors `frontend/lib/services/authService.ts`.
class AuthService {
  const AuthService(this._api);
  final ApiClient _api;

  /// Signs in with email and password.
  ///
  /// `/auth/login` returns both tokens in the response body (as well as setting
  /// cookies for the web app), which is what lets the apps use Bearer auth.
  Future<AuthUser> login({
    required String email,
    required String password,
    String? cafeId,
  }) async {
    final res = await _api.postJson('/auth/login', body: {
      'email': email.trim().toLowerCase(),
      'password': password,
      if (cafeId != null) 'cafe_id': cafeId,
    });

    await _adopt(res);
    final user = res['user'];
    return AuthUser.fromJson(user is Map<String, dynamic> ? user : res);
  }

  /// Signs in with a numeric staff id and PIN — the fast path for a waiter
  /// starting a shift on a shared device.
  Future<AuthUser> staffLogin({
    required String staffId,
    required String password,
    String? cafeCode,
    String? deviceId,
    String? deviceLabel,
    String? platform,
  }) async {
    final res = await _api.postJson('/auth/staff-login', body: {
      'staff_id': staffId,
      'password': password,
      if (cafeCode != null) 'cafe_code': cafeCode,
      if (deviceId != null) 'device_id': deviceId,
      if (deviceLabel != null) 'device_label': deviceLabel,
      if (platform != null) 'platform': platform,
    });
    await _adopt(res);
    final user = res['user'];
    return AuthUser.fromJson(user is Map<String, dynamic> ? user : res);
  }

  Future<void> _adopt(Map<String, dynamic> res) async {
    final access = res['access_token'] as String?;
    final refresh = res['refresh_token'] as String?;
    if (access != null && refresh != null) {
      await _api.adoptSession(accessToken: access, refreshToken: refresh);
    }
  }

  Future<AuthUser> me() async =>
      AuthUser.fromJson(await _api.getJson('/auth/me'));

  /// A short-lived JWT for the socket handshake. The socket server derives room
  /// membership from this token alone (Phase 0.1), so it must carry `cafe_id`.
  Future<String> socketToken() async {
    final res = await _api.getJson('/auth/me/socket-token');
    return res['token'] as String? ?? '';
  }

  Future<void> logout() async {
    // Best-effort server-side revocation; the local session is cleared either
    // way so a failed network call can never strand a user in a logged-in UI.
    try {
      await _api.postJson('/auth/logout');
    } catch (_) {
      // Intentionally ignored.
    }
    await _api.clearSession();
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) =>
      _api.postJson('/auth/change-password', body: {
        'current_password': currentPassword,
        'new_password': newPassword,
      });

  Future<void> setupPassword({required String newPassword}) async {
    final res = await _api.postJson(
      '/auth/setup-password',
      body: {'new_password': newPassword},
    );
    await _adopt(res);
  }

  Future<void> registerDevice(
          {required String token,
          required String deviceId,
          String platform = 'android',
          String? label}) =>
      _api.postJson('/push/fcm', body: {
        'token': token,
        'device_id': deviceId,
        'platform': platform,
        if (label != null) 'device_label': label
      });

  Future<Map<String, dynamic>> availability() =>
      _api.getJson('/staff/availability');
  Future<Map<String, dynamic>> setAvailability(bool available) =>
      _api.patchJson('/staff/availability', body: {'available': available});
  Future<void> sendTestAlert() => _api.postJson('/push/test-alert');
}

/// One line being sent to the server when creating an order.
///
/// A named class rather than an inline record so call sites read clearly and
/// the shape can gain fields (modifiers, course numbers) without breaking them.
class NewOrderLine {
  const NewOrderLine({
    required this.menuItemId,
    required this.quantity,
    this.instructions,
  });

  final String menuItemId;
  final int quantity;
  final String? instructions;

  Map<String, dynamic> toJson() => {
        'menu_item_id': menuItemId,
        'quantity': quantity,
        if (instructions != null && instructions!.isNotEmpty)
          'special_instructions': instructions,
      };
}

/// Menu categories and items. Mirrors `menuService.ts`.
class MenuService {
  const MenuService(this._api);
  final ApiClient _api;

  Future<List<Category>> categories() async {
    final rows =
        await _api.getList('/menu/categories', envelopeKey: 'categories');
    final list = rows.map(Category.fromJson).toList()
      ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return list;
  }

  Future<List<MenuItem>> items(
      {String? categoryId, bool? availableOnly}) async {
    final rows =
        await _api.getList('/menu/items', envelopeKey: 'items', query: {
      if (categoryId != null) 'category_id': categoryId,
      if (availableOnly == true) 'available': 'true',
    });
    return rows.map(MenuItem.fromJson).toList(growable: false);
  }

  /// Flips availability — the single most-used action during a service when
  /// something runs out.
  Future<void> toggleAvailability(String itemId) =>
      _api.patchJson('/menu/items/$itemId/toggle');

  // ── Admin CRUD ────────────────────────────────────────────────────────────

  Future<MenuItem> createItem(Map<String, dynamic> payload) async =>
      MenuItem.fromJson(await _api.postJson('/menu/items', body: payload));

  Future<MenuItem> updateItem(String id, Map<String, dynamic> payload) async =>
      MenuItem.fromJson(await _api.putJson('/menu/items/$id', body: payload));

  Future<void> deleteItem(String id) => _api.delete('/menu/items/$id');

  Future<MenuItem> setSpecial(String id,
          {required bool isSpecial, String? note}) async =>
      MenuItem.fromJson(await _api.patchJson('/menu/items/$id/special', body: {
        'is_todays_special': isSpecial,
        if (note != null) 'special_note': note
      }));

  Future<Category> createCategory(Map<String, dynamic> payload) async =>
      Category.fromJson(await _api.postJson('/menu/categories', body: payload));

  Future<Category> updateCategory(
          String id, Map<String, dynamic> payload) async =>
      Category.fromJson(
          await _api.putJson('/menu/categories/$id', body: payload));

  Future<void> deleteCategory(String id) => _api.delete('/menu/categories/$id');
}

/// Orders: the core of both apps. Mirrors `orderService.ts`.
class OrderService {
  const OrderService(this._api);
  final ApiClient _api;

  Future<List<Order>> list({
    OrderStatus? status,
    String? tableId,
    String? dateFrom,
    String? dateTo,
    int page = 1,
    int limit = 20,
  }) async {
    final rows = await _api.getList('/orders', envelopeKey: 'orders', query: {
      if (status != null) 'status': status.wire,
      if (tableId != null) 'table_id': tableId,
      if (dateFrom != null) 'date_from': dateFrom,
      if (dateTo != null) 'date_to': dateTo,
      'page': page,
      'limit': limit,
    });
    return rows.map(Order.fromJson).toList(growable: false);
  }

  Future<Order> byId(String id) async =>
      Order.fromJson(await _api.getJson('/orders/$id'));

  /// Creates an order.
  ///
  /// [clientOrderId] is the idempotency key added in Phase 0.2. An offline
  /// station MUST supply one: without it, a retry over a flaky connection
  /// creates a second order and double-charges the customer. With it, the
  /// server returns the original order and a 200.
  Future<Order> create({
    required OrderType orderType,
    required List<NewOrderLine> items,
    String? tableId,
    String? notes,
    String? kitchenNotes,
    String? customerPhone,
    String? discountCode,
    String? clientOrderId,
  }) async {
    final res = await _api.postJson('/orders', body: {
      'order_type': orderType.wire,
      'items': items.map((i) => i.toJson()).toList(),
      if (tableId != null) 'table_id': tableId,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
      if (kitchenNotes != null && kitchenNotes.isNotEmpty)
        'kitchen_notes': kitchenNotes,
      if (customerPhone != null && customerPhone.isNotEmpty)
        'customer_phone': customerPhone,
      if (discountCode != null && discountCode.isNotEmpty)
        'discount_code': discountCode,
      if (clientOrderId != null) 'client_order_id': clientOrderId,
    });
    return Order.fromJson(res);
  }

  /// Settles a bill.
  ///
  /// [clientPaymentId] guards against a replayed settlement double-applying
  /// khata or loyalty. [offlineBillNumber] is set when the station already
  /// printed a locally-minted number — the server accepts it verbatim so the
  /// customer's paper receipt always matches the database.
  Future<Order> pay(
    String orderId, {
    required PaymentMethod method,
    String? customerPhone,
    String? clientPaymentId,
    String? offlineBillNumber,
  }) async {
    final res = await _api.postJson('/orders/$orderId/pay', body: {
      'payment_method': method.wire,
      if (customerPhone != null && customerPhone.isNotEmpty)
        'customer_phone': customerPhone,
      if (clientPaymentId != null) 'client_payment_id': clientPaymentId,
      if (offlineBillNumber != null) 'offline_bill_number': offlineBillNumber,
    });
    return Order.fromJson(res);
  }

  Future<Order> updateStatus(String orderId, OrderStatus status) async =>
      Order.fromJson(
        await _api.patchJson('/orders/$orderId/status',
            body: {'status': status.wire}),
      );

  Future<void> updateItemStatus(
    String orderId,
    String itemId,
    OrderItemStatus status,
  ) =>
      _api.patchJson('/orders/$orderId/items/$itemId/status',
          body: {'status': status.wire});

  /// Fetches the canonical tax invoice (Phase 0.4). This is what the thermal
  /// printer renders; never re-derive the totals locally.
  Future<Map<String, dynamic>> printPayload(String orderId) =>
      _api.getJson('/orders/$orderId/print-payload');

  Future<void> callWaiter(String orderId, {String? guestSessionId}) =>
      _api.postJson('/orders/$orderId/call-waiter', body: {
        if (guestSessionId != null) 'guest_session_id': guestSessionId,
      });

  Future<Order> append(String orderId,
          {required List<NewOrderLine> items, String? kitchenNotes}) async =>
      Order.fromJson(await _api.postJson('/orders/$orderId/append', body: {
        'items': items.map((i) => i.toJson()).toList(),
        if (kitchenNotes != null) 'kitchen_notes': kitchenNotes
      }));

  Future<Order> claim(String orderId) async =>
      Order.fromJson(await _api.postJson('/orders/$orderId/claim'));
  Future<Order> cancel(String orderId, {required String reason}) async =>
      Order.fromJson(await _api
          .postJson('/orders/$orderId/cancel', body: {'reason': reason}));
}

/// Tables and their live status. Mirrors `tableService.ts`.
class TableService {
  const TableService(this._api);
  final ApiClient _api;

  Future<List<CafeTable>> list() async {
    final rows = await _api.getList('/tables', envelopeKey: 'tables');
    return rows.map(CafeTable.fromJson).toList(growable: false);
  }

  Future<CafeTable> create(
          {required String name, required int capacity, String? floor}) async =>
      CafeTable.fromJson(await _api.postJson('/tables', body: {
        'name': name,
        'capacity': capacity,
        if (floor != null && floor.isNotEmpty) 'floor': floor,
      }));

  Future<CafeTable> update(String id,
          {String? name, int? capacity, String? floor}) async =>
      CafeTable.fromJson(await _api.putJson('/tables/$id', body: {
        if (name != null) 'name': name,
        if (capacity != null) 'capacity': capacity,
        'floor': floor,
      }));

  Future<CafeTable> updateStatus(String id, TableStatus status) async =>
      CafeTable.fromJson(await _api
          .patchJson('/tables/$id/status', body: {'status': status.wire}));

  Future<void> assignStaff(String tableId, String? staffId) => _api
      .patchJson('/tables/$tableId/assign-staff', body: {'staff_id': staffId});

  Future<String> regenerateQr(String tableId) async =>
      (await _api.postJson('/tables/$tableId/regenerate-qr'))['qr_token']
          as String? ??
      '';
}

/// Customer CRM. Mirrors `customerService.ts`.
class CustomerService {
  const CustomerService(this._api);
  final ApiClient _api;

  Future<List<Customer>> list({String? search}) async {
    final rows =
        await _api.getList('/customers', envelopeKey: 'customers', query: {
      if (search != null && search.isNotEmpty) 'search': search,
    });
    return rows.map(Customer.fromJson).toList(growable: false);
  }

  /// Creates a new customer record on the server.
  Future<Customer> create({
    required String phone,
    String? name,
    String? email,
  }) async {
    final res = await _api.postJson('/customers', body: {
      'phone': phone,
      if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
      if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
    });
    return Customer.fromJson(res);
  }
}

/// Cafe profile and settings. Mirrors `cafeService.ts`.
class CafeService {
  const CafeService(this._api);
  final ApiClient _api;

  Future<CafeSettings> settings() async =>
      CafeSettings.fromJson(await _api.getJson('/settings'));

  Future<CafeSettings> profile() async =>
      CafeSettings.fromJson(await _api.getJson('/cafe/profile'));

  /// Full profile for the admin surface: plan tier, address, email and logo.
  Future<CafeProfileData> profileDetail() async =>
      CafeProfileData.fromJson(await _api.getJson('/cafe/profile'));

  /// Persists the editable fields. Only non-null values are sent.
  Future<CafeProfileData> updateProfile({
    String? name,
    String? description,
    String? address,
    String? phone,
    String? email,
    String? vatNumber,
    String? logoUrl,
  }) async =>
      CafeProfileData.fromJson(await _api.putJson('/cafe/profile', body: {
        if (name != null) 'name': name,
        if (description != null) 'description': description,
        if (address != null) 'address': address,
        if (phone != null) 'phone': phone,
        if (email != null) 'email': email,
        if (vatNumber != null) 'vat_number': vatNumber,
        if (logoUrl != null) 'logo_url': logoUrl,
      }));

  /// Branches in the brand, for the multi-cafe switcher that drives
  /// `X-Branch-Id`.
  Future<List<Map<String, dynamic>>> branches() =>
      _api.getList('/cafe/branches', envelopeKey: 'branches');

  /// Safe public lookup used before a waiter authenticates a shared handset.
  Future<Map<String, dynamic>> resolveWaiterCode(String code) =>
      _api.getJson('/cafe/waiter-code/resolve',
          query: {'code': code.trim().toLowerCase()});
}

/// Staff alerts. Mirrors `notificationService.ts`.
class NotificationService {
  const NotificationService(this._api);
  final ApiClient _api;

  Future<List<AppNotification>> list({bool unreadOnly = false}) async {
    final rows = await _api.getList('/notifications',
        envelopeKey: 'notifications',
        query: {if (unreadOnly) 'unread': 'true'});
    return rows.map(AppNotification.fromJson).toList(growable: false);
  }

  Future<void> acknowledge(String id) =>
      _api.postJson('/notifications/$id/acknowledge');

  Future<void> markDelivered(String id) =>
      _api.postJson('/notifications/$id/delivered');

  Future<void> markRead(String id) => _api.postJson('/notifications/$id/read');

  Future<void> markAllRead() => _api.postJson('/notifications/read-all');
}

/// The kitchen ticket queue. Mirrors the `/kot` route.
class KotService {
  const KotService(this._api);
  final ApiClient _api;

  Future<List<Map<String, dynamic>>> pending() =>
      _api.getList('/kot', envelopeKey: 'kots');

  Future<void> updateStatus(String kotId, String status) =>
      _api.patchJson('/kot', body: {'kot_id': kotId, 'status': status});
}

/// Reports and analytics. Mirrors `reportService.ts`.
class ReportService {
  const ReportService(this._api);
  final ApiClient _api;

  Future<Map<String, dynamic>> summary({DateTime? from, DateTime? to}) =>
      _api.getJson('/reports/summary', query: _range(from, to));

  /// Dashboard KPI strip. Requires `can_view_analytics`; a 403 surfaces as
  /// [ApiException] and the admin dashboard shows the restricted-access panel.
  Future<AdminSummary> platformSummary({DateTime? from, DateTime? to}) async =>
      AdminSummary.fromJson(await _api.getJson('/reports/platform-summary',
          query: _range(from, to)));

  Future<List<Map<String, dynamic>>> topSellers(
          {DateTime? from, DateTime? to}) =>
      _api.getList('/reports/top-sellers',
          envelopeKey: 'items', query: _range(from, to));

  Future<List<Map<String, dynamic>>> dailyTrendRaw(
          {DateTime? from, DateTime? to}) =>
      _api.getList('/reports/daily-trend',
          envelopeKey: 'days', query: _range(from, to));

  Future<List<DailyTrendPoint>> dailyTrend(
          {int days = 30, DateTime? from, DateTime? to}) async =>
      (await _api.getList('/reports/daily-trend',
              envelopeKey: 'days', query: {'days': days, ..._range(from, to)}))
          .map(DailyTrendPoint.fromJson)
          .toList(growable: false);

  Future<List<HourlyCount>> hourlyHeatmap(
          {DateTime? from, DateTime? to}) async =>
      (await _api.getList('/reports/hourly-heatmap', query: _range(from, to)))
          .map(HourlyCount.fromJson)
          .toList(growable: false);

  Future<List<StaffReportRow>> staffReport(
          {DateTime? from, DateTime? to}) async =>
      (await _api.getList('/reports/staff', query: _range(from, to)))
          .map(StaffReportRow.fromJson)
          .toList(growable: false);

  Future<List<PaymentReportRow>> paymentReport(
          {DateTime? from, DateTime? to}) async =>
      (await _api.getList('/reports/payments', query: _range(from, to)))
          .map(PaymentReportRow.fromJson)
          .toList(growable: false);

  Future<List<ItemReportRow>> itemReport(
          {DateTime? from, DateTime? to}) async =>
      (await _api.getList('/reports/items', query: _range(from, to)))
          .map(ItemReportRow.fromJson)
          .toList(growable: false);

  Future<Map<String, dynamic>> payments({DateTime? from, DateTime? to}) =>
      _api.getJson('/reports/payments', query: _range(from, to));

  static Map<String, dynamic> _range(DateTime? from, DateTime? to) => {
        if (from != null) 'date_from': from.toIso8601String(),
        if (to != null) 'date_to': to.toIso8601String(),
      };
}

/// Billing-station helpers. Mirrors the routes under `/staff/` that the web
/// `/staff/dashboard` page uses, so the desktop app shows the same daily
/// picture without running a separate admin portal.
///
/// The guard on the server is [requireStaff], which covers all cashier-grade
/// and above roles — exactly what logs into the till.
class StaffService {
  const StaffService(this._api);
  final ApiClient _api;

  /// Today's shift snapshot: order counts, revenue totals, the last few bills,
  /// and any handoff notes. Mirrors `/api/staff/shift-summary`.
  ///
  /// This is a read-only summary: the till may display it but must not
  /// derive business decisions (e.g. shift open/close) from it — the backend
  /// has no shift concept in the schema; the window is always a calendar day.
  Future<ShiftSummary> shiftSummary() async =>
      ShiftSummary.fromJson(await _api.getJson('/staff/shift-summary'));
}
