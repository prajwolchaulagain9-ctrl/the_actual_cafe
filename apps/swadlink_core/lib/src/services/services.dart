import '../api/api_client.dart';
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
  }) async {
    final res = await _api.postJson('/auth/staff-login', body: {
      'staff_id': staffId,
      'password': password,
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

  Future<AuthUser> me() async => AuthUser.fromJson(await _api.getJson('/auth/me'));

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
    final rows = await _api.getList('/menu/categories', envelopeKey: 'categories');
    final list = rows.map(Category.fromJson).toList()
      ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return list;
  }

  Future<List<MenuItem>> items({String? categoryId, bool? availableOnly}) async {
    final rows = await _api.getList('/menu/items', envelopeKey: 'items', query: {
      if (categoryId != null) 'category_id': categoryId,
      if (availableOnly == true) 'available': 'true',
    });
    return rows.map(MenuItem.fromJson).toList(growable: false);
  }

  /// Flips availability — the single most-used action during a service when
  /// something runs out.
  Future<void> toggleAvailability(String itemId) =>
      _api.patchJson('/menu/items/$itemId/toggle');
}

/// Orders: the core of both apps. Mirrors `orderService.ts`.
class OrderService {
  const OrderService(this._api);
  final ApiClient _api;

  Future<List<Order>> list({
    OrderStatus? status,
    String? tableId,
    int page = 1,
    int limit = 20,
  }) async {
    final rows = await _api.getList('/orders', envelopeKey: 'orders', query: {
      if (status != null) 'status': status.wire,
      if (tableId != null) 'table_id': tableId,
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
        await _api.patchJson('/orders/$orderId/status', body: {'status': status.wire}),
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
}

/// Tables and their live status. Mirrors `tableService.ts`.
class TableService {
  const TableService(this._api);
  final ApiClient _api;

  Future<List<CafeTable>> list() async {
    final rows = await _api.getList('/tables', envelopeKey: 'tables');
    return rows.map(CafeTable.fromJson).toList(growable: false);
  }

  Future<void> assignStaff(String tableId, String staffId) =>
      _api.patchJson('/tables/$tableId/assign-staff', body: {'staff_id': staffId});
}

/// Customer CRM. Mirrors `customerService.ts`.
class CustomerService {
  const CustomerService(this._api);
  final ApiClient _api;

  Future<List<Customer>> list({String? search}) async {
    final rows = await _api.getList('/customers', envelopeKey: 'customers', query: {
      if (search != null && search.isNotEmpty) 'search': search,
    });
    return rows.map(Customer.fromJson).toList(growable: false);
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

  /// Branches in the brand, for the multi-cafe switcher that drives
  /// `X-Branch-Id`.
  Future<List<Map<String, dynamic>>> branches() =>
      _api.getList('/cafe/branches', envelopeKey: 'branches');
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

  Future<List<Map<String, dynamic>>> topSellers({DateTime? from, DateTime? to}) =>
      _api.getList('/reports/top-sellers',
          envelopeKey: 'items', query: _range(from, to));

  Future<List<Map<String, dynamic>>> dailyTrend({DateTime? from, DateTime? to}) =>
      _api.getList('/reports/daily-trend',
          envelopeKey: 'days', query: _range(from, to));

  Future<Map<String, dynamic>> payments({DateTime? from, DateTime? to}) =>
      _api.getJson('/reports/payments', query: _range(from, to));

  static Map<String, dynamic> _range(DateTime? from, DateTime? to) => {
        if (from != null) 'from': from.toIso8601String(),
        if (to != null) 'to': to.toIso8601String(),
      };
}
