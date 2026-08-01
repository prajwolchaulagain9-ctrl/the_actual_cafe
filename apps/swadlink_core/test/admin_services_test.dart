import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:test/test.dart';

/// The admin surface is how the team monitors and controls every cafe remotely.
/// These tests pin the endpoints and the role gating; the server enforces the
/// real boundary, so the client checks here only decide what is shown.
void main() {
  ({ApiClient api, List<String> calls, List<Object?> bodies}) build(
      String Function(RequestOptions) respond) {
    final calls = <String>[];
    final bodies = <Object?>[];
    final dio = Dio();
    dio.httpClientAdapter = _Adapter((options) async {
      calls.add('${options.method} ${options.path}');
      bodies.add(options.data);
      return ResponseBody.fromString(
        respond(options),
        200,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );
    });
    return (
      api: ApiClient(
          baseUrl: 'http://x', tokenStore: InMemoryTokenStore(), dio: dio),
      calls: calls,
      bodies: bodies,
    );
  }

  group('PlatformService', () {
    test('lists cafes from the envelope', () async {
      final s = build((_) =>
          '{"cafes":[{"id":"c1","name":"Everest","slug":"everest","brand_id":"b1",'
          '"is_active":true,"plan_tier":"pro","max_tables":20}]}');
      final cafes = await PlatformService(s.api).cafes();
      expect(cafes.length, 1);
      expect(cafes.first.name, 'Everest');
      expect(cafes.first.planTier, 'pro');
      expect(cafes.first.maxTables, 20);
      expect(s.calls, ['GET /platform/cafes']);
    });

    test('flags an expired plan even while the cafe is still active', () async {
      // A lapsed plan reads as active until someone acts on it, so the
      // distinction has to be computed.
      final s = build((_) =>
          '{"cafes":[{"id":"c1","name":"X","slug":"x","brand_id":"b1",'
          '"is_active":true,"plan_tier":"trial","plan_expires_at":"2026-01-01T00:00:00Z"}]}');
      final cafe = (await PlatformService(s.api).cafes()).single;
      expect(cafe.isActive, isTrue);
      expect(cafe.isExpired(DateTime.utc(2026, 8, 1)), isTrue);
      expect(cafe.isExpired(DateTime.utc(2025, 12, 1)), isFalse);
    });

    test('a cafe with no expiry never reads as expired', () async {
      final s = build((_) =>
          '{"cafes":[{"id":"c1","name":"X","slug":"x","brand_id":"b1","is_active":true}]}');
      final cafe = (await PlatformService(s.api).cafes()).single;
      expect(cafe.isExpired(DateTime.utc(2030)), isFalse);
    });

    test('toggling a cafe hits the toggle endpoint', () async {
      // The most consequential action here: this stops a business trading.
      final s = build((_) => '{}');
      await PlatformService(s.api).toggleCafe('c1');
      expect(s.calls, ['PATCH /platform/cafes/c1/toggle']);
    });

    test('setting limits sends only what changed', () async {
      final s = build((_) => '{}');
      await PlatformService(s.api).setCafeLimits('c1', maxTables: 30);
      final body = s.bodies.single as Map;
      expect(body['max_tables'], 30);
      expect(body.containsKey('plan_tier'), isFalse);
      expect(body.containsKey('plan_expires_at'), isFalse);
    });

    test('parses pending cafe requests', () async {
      final s = build((_) =>
          '{"requests":[{"id":"r1","cafe_name":"New Cafe","owner_name":"Ram",'
          '"owner_email":"ram@example.com","status":"pending",'
          '"created_at":"2026-08-01T10:00:00Z","table_count":12}]}');
      final reqs = await PlatformService(s.api).cafeRequests(status: 'pending');
      expect(reqs.single.cafeName, 'New Cafe');
      expect(reqs.single.isPending, isTrue);
      expect(reqs.single.tableCount, 12);
      expect(s.calls.single, contains('/platform/cafe-requests'));
    });

    test('rejecting a request requires a reason', () async {
      // An applicant told "no" with no explanation just reapplies.
      final s = build((_) => '{}');
      await PlatformService(s.api).rejectRequest('r1', reason: 'Incomplete details');
      expect((s.bodies.single as Map)['admin_message'], 'Incomplete details');
    });

    test('cross-cafe analytics passes the date range', () async {
      final s = build((_) => '{"total_revenue":"125000.00"}');
      await PlatformService(s.api).analytics(
        from: DateTime.utc(2026, 7, 1),
        to: DateTime.utc(2026, 8, 1),
      );
      expect(s.calls.single, startsWith('GET /platform/analytics'));
    });
  });

  group('AdminService', () {
    test('reaches the cafe-scoped endpoints', () async {
      final s = build((o) {
        if (o.path.contains('staff')) return '{"staff":[{"id":"u1"}]}';
        if (o.path.contains('inventory')) return '{"items":[]}';
        return '{}';
      });
      final admin = AdminService(s.api);
      await admin.staff();
      await admin.inventory();
      await admin.deactivateStaff('u1');
      expect(s.calls, [
        'GET /staff',
        'GET /inventory',
        'PATCH /staff/u1/deactivate',
      ]);
    });

    test('review replies send the text', () async {
      final s = build((_) => '{}');
      await AdminService(s.api).replyToReview('rv1', 'Thank you for visiting!');
      expect((s.bodies.single as Map)['reply'], 'Thank you for visiting!');
    });
  });

  group('BranchSwitcher', () {
    test('loads branches and selects one via X-Branch-Id', () async {
      final s = build((_) =>
          '{"branches":[{"id":"b1","name":"Thamel","brand_id":"br1","is_active":true},'
          '{"id":"b2","name":"Patan","brand_id":"br1","is_active":true}]}');
      final switcher = BranchSwitcher(s.api);
      final branches = await switcher.load();
      expect(branches.length, 2);

      await switcher.select('b2');
      expect(await switcher.activeId, 'b2');

      // Null returns the user to their own cafe.
      await switcher.select(null);
      expect(await switcher.activeId, isNull);
    });

    test('the selected branch rides on subsequent requests', () async {
      final headers = <String?>[];
      final dio = Dio();
      dio.httpClientAdapter = _Adapter((o) async {
        headers.add(o.headers['X-Branch-Id'] as String?);
        return ResponseBody.fromString('{"staff":[]}', 200, headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        });
      });
      final api = ApiClient(
          baseUrl: 'http://x', tokenStore: InMemoryTokenStore(), dio: dio);

      await AdminService(api).staff();
      expect(headers.last, isNull);

      await BranchSwitcher(api).select('b2');
      await AdminService(api).staff();
      expect(headers.last, 'b2');
    });

    test('hidden for a single-cafe user', () async {
      // A control with one option is noise on a small screen.
      final s = build((_) =>
          '{"branches":[{"id":"b1","name":"Only","brand_id":"br1","is_active":true}]}');
      final switcher = BranchSwitcher(s.api);
      await switcher.load();
      expect(switcher.isAvailableFor(UserRole.cafeOwner), isFalse);
    });

    test('shown to a manager with several branches', () async {
      final s = build((_) =>
          '{"branches":[{"id":"b1","name":"A","brand_id":"br1","is_active":true},'
          '{"id":"b2","name":"B","brand_id":"br1","is_active":true}]}');
      final switcher = BranchSwitcher(s.api);
      await switcher.load();
      expect(switcher.isAvailableFor(UserRole.cafeOwner), isTrue);
      expect(switcher.isAvailableFor(UserRole.platformAdmin), isTrue);
      // A waiter has nothing to switch between.
      expect(switcher.isAvailableFor(UserRole.waiter), isFalse);
    });
  });

  group('AdminCapabilities mirror the server guards', () {
    test('only a platform admin manages the platform', () {
      expect(const AdminCapabilities(UserRole.platformAdmin).canManagePlatform, isTrue);
      for (final r in [
        UserRole.cafeOwner, UserRole.admin, UserRole.branchAdmin,
        UserRole.waiter, UserRole.customer,
      ]) {
        expect(AdminCapabilities(r).canManagePlatform, isFalse, reason: r.wire);
        expect(AdminCapabilities(r).canApproveCafeRequests, isFalse, reason: r.wire);
        expect(AdminCapabilities(r).canToggleCafes, isFalse, reason: r.wire);
        expect(AdminCapabilities(r).canViewAuditLog, isFalse, reason: r.wire);
      }
    });

    test('managers run their cafe', () {
      for (final r in [
        UserRole.cafeOwner, UserRole.admin, UserRole.branchAdmin,
        UserRole.platformAdmin,
      ]) {
        final caps = AdminCapabilities(r);
        expect(caps.canManageCafe, isTrue, reason: r.wire);
        expect(caps.canManageStaff, isTrue, reason: r.wire);
        expect(caps.canViewReports, isTrue, reason: r.wire);
        expect(caps.canViewRevenue, isTrue, reason: r.wire);
      }
    });

    test('floor staff use the POS but see no revenue', () {
      // A waiter taking orders has no business reading the day's takings.
      for (final r in [UserRole.waiter, UserRole.kitchenStaff, UserRole.cashier]) {
        final caps = AdminCapabilities(r);
        expect(caps.canUsePos, isTrue, reason: r.wire);
        expect(caps.canSettleBills, isTrue, reason: r.wire);
        expect(caps.canViewRevenue, isFalse, reason: r.wire);
        expect(caps.canManageStaff, isFalse, reason: r.wire);
      }
    });

    test('a customer can do nothing in the admin surface', () {
      const caps = AdminCapabilities(UserRole.customer);
      expect(caps.canUsePos, isFalse);
      expect(caps.canManageCafe, isFalse);
      expect(caps.canViewRevenue, isFalse);
      expect(caps.canSettleBills, isFalse);
    });

    test('an unknown role is denied everything', () {
      // Forward compatibility must fail closed, not open.
      const caps = AdminCapabilities(UserRole.unknown);
      expect(caps.canUsePos, isFalse);
      expect(caps.canManagePlatform, isFalse);
      expect(caps.canViewRevenue, isFalse);
    });
  });
}

class _Adapter implements HttpClientAdapter {
  _Adapter(this.handler);
  final Future<ResponseBody> Function(RequestOptions) handler;

  @override
  Future<ResponseBody> fetch(
          RequestOptions options, Stream<Uint8List>? _, Future<void>? __) =>
      handler(options);

  @override
  void close({bool force = false}) {}
}
