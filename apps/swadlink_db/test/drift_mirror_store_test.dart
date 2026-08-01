import 'package:decimal/decimal.dart';
import 'package:drift/drift.dart' show driftRuntimeOptions;
import 'package:swadlink_core/swadlink_core.dart' as core;
import 'package:swadlink_db/swadlink_db.dart';
import 'package:test/test.dart';

void main() {
  setUpAll(() => driftRuntimeOptions.dontWarnAboutMultipleDatabases = true);

  group('DriftMirrorStore', () {
    late SwadlinkDatabase db;
    late DriftMirrorStore store;

    setUp(() {
      db = SwadlinkDatabase(openMemoryConnection());
      store = DriftMirrorStore(db);
    });

    tearDown(() async => db.close());

    // ── Menu Items ─────────────────────────────────────────────────────────

    test('upserts and retrieves menu items', () async {
      final item = core.MenuItem(
        id: 'mi-1',
        categoryId: 'cat-1',
        nameEn: 'Momo',
        nameNe: 'मम',
        price: Decimal.parse('120'),
        isAvailable: true,
        imageUrl: 'https://example.com/momo.jpg',
      );

      await store.upsertMenuItems([item]);
      final result = await store.menuItemsAll();

      expect(result, hasLength(1));
      expect(result.first.id, 'mi-1');
      expect(result.first.nameEn, 'Momo');
      expect(result.first.nameNe, 'मम');
      expect(result.first.price, Decimal.parse('120'));
      expect(result.first.isAvailable, isTrue);
      expect(result.first.imageUrl, 'https://example.com/momo.jpg');
    });

    test('upsert is idempotent — repeated call replaces, not duplicates', () async {
      final item = core.MenuItem(
        id: 'mi-2',
        categoryId: 'cat-1',
        nameEn: 'Chowmein',
        nameNe: 'चाउमिन',
        price: Decimal.parse('150'),
        isAvailable: true,
      );

      await store.upsertMenuItems([item]);
      // Second upsert with updated price
      await store.upsertMenuItems([
        core.MenuItem(
          id: 'mi-2',
          categoryId: 'cat-1',
          nameEn: 'Chowmein',
          nameNe: 'चाउमिन',
          price: Decimal.parse('160'),
          isAvailable: true,
        ),
      ]);

      final result = await store.menuItemsAll();
      expect(result, hasLength(1));
      expect(result.first.price, Decimal.parse('160'));
    });

    test('filterByCategory returns only matching items', () async {
      await store.upsertMenuItems([
        core.MenuItem(id: 'mi-1', categoryId: 'cat-A', nameEn: 'A', nameNe: '', price: Decimal.parse('100'), isAvailable: true),
        core.MenuItem(id: 'mi-2', categoryId: 'cat-B', nameEn: 'B', nameNe: '', price: Decimal.parse('200'), isAvailable: true),
        core.MenuItem(id: 'mi-3', categoryId: 'cat-A', nameEn: 'C', nameNe: '', price: Decimal.parse('300'), isAvailable: true),
      ]);

      final catA = await store.menuItemsByCategory('cat-A');
      expect(catA.map((e) => e.id).toSet(), {'mi-1', 'mi-3'});
    });

    test('wipeMenuItems empties the table', () async {
      await store.upsertMenuItems([
        core.MenuItem(id: 'mi-1', categoryId: 'cat-1', nameEn: 'A', nameNe: '', price: Decimal.parse('100'), isAvailable: true),
      ]);
      await store.wipeMenuItems();
      expect(await store.menuItemsAll(), isEmpty);
    });

    test('money round-trips without floating-point drift', () async {
      final price = Decimal.parse('299.99');
      await store.upsertMenuItems([
        core.MenuItem(id: 'mi-money', categoryId: 'cat-1', nameEn: 'X', nameNe: '', price: price, isAvailable: true),
      ]);
      final fetched = (await store.menuItemsAll()).first;
      expect(fetched.price, price);
      expect(fetched.price.toString(), '299.99');
    });

    // ── Categories ─────────────────────────────────────────────────────────

    test('upserts categories in position order', () async {
      await store.upsertCategories([
        const core.Category(id: 'c2', nameEn: 'Drinks', nameNe: 'पेय', sortOrder: 2, isActive: true),
        const core.Category(id: 'c1', nameEn: 'Food', nameNe: 'खाना', sortOrder: 1, isActive: true),
      ]);

      final cats = await store.categoriesAll();
      expect(cats.map((c) => c.id).toList(), ['c1', 'c2']);
    });

    test('wipeCategories clears all', () async {
      await store.upsertCategories([
        const core.Category(id: 'c1', nameEn: 'X', nameNe: '', sortOrder: 1, isActive: true),
      ]);
      await store.wipeCategories();
      expect(await store.categoriesAll(), isEmpty);
    });

    // ── Tables ─────────────────────────────────────────────────────────────

    test('upserts and retrieves tables', () async {
      await store.upsertTables([
        core.CafeTable(id: 't1', name: 'Table 1', capacity: 4, status: core.TableStatus.available, qrToken: 'tok'),
        core.CafeTable(id: 't2', name: 'Table 2', capacity: 2, status: core.TableStatus.occupied, qrToken: 'tok2'),
      ]);

      final tables = await store.tablesAll();
      expect(tables, hasLength(2));
      final t1 = tables.firstWhere((t) => t.id == 't1');
      expect(t1.name, 'Table 1');
      expect(t1.status, core.TableStatus.available);
      expect(t1.isFree, isTrue);
    });

    test('wipeTables clears all', () async {
      await store.upsertTables([
        core.CafeTable(id: 't1', name: 'T1', capacity: 4, status: core.TableStatus.available, qrToken: 'tok'),
      ]);
      await store.wipeTables();
      expect(await store.tablesAll(), isEmpty);
    });

    // ── Cafe Settings ───────────────────────────────────────────────────────

    test('upserts and retrieves cafe settings', () async {
      final settings = core.CafeSettings(
        cafeId: 'cafe-1',
        cafeName: 'Test Cafe',
        vatPercentage: Decimal.fromInt(13),
        currency: 'NPR',
        timezone: 'Asia/Kathmandu',
        cafeNameNe: 'टेस्ट क्याफे',
      );

      await store.upsertCafeSettings(settings);
      final fetched = await store.cafeSettingsGet();

      expect(fetched, isNotNull);
      expect(fetched!.cafeId, 'cafe-1');
      expect(fetched.cafeName, 'Test Cafe');
      expect(fetched.vatPercentage, Decimal.fromInt(13));
      expect(fetched.currency, 'NPR');
    });

    test('cafeSettingsGet returns null when empty', () async {
      expect(await store.cafeSettingsGet(), isNull);
    });

    test('wipeCafeSettings empties', () async {
      final settings = core.CafeSettings(
        cafeId: 'cafe-1',
        cafeName: 'X',
        vatPercentage: Decimal.fromInt(13),
        currency: 'NPR',
        timezone: 'Asia/Kathmandu',
      );
      await store.upsertCafeSettings(settings);
      await store.wipeCafeSettings();
      expect(await store.cafeSettingsGet(), isNull);
    });

    // ── Customers ───────────────────────────────────────────────────────────

    test('upserts and retrieves customer by phone', () async {
      final customer = core.Customer(
        id: 'cust-1',
        phone: '9801234567',
        name: 'Ram Bahadur',
        loyaltyPoints: 50,
        khataBalance: Decimal.zero,
        totalVisits: 5,
        totalSpent: Decimal.parse('2500'),
      );

      await store.upsertCustomers([customer]);
      final fetched = await store.customerByPhone('9801234567');

      expect(fetched, isNotNull);
      expect(fetched!.id, 'cust-1');
      expect(fetched.name, 'Ram Bahadur');
      expect(fetched.loyaltyPoints, 50);
      expect(fetched.totalSpent, Decimal.parse('2500'));
    });

    test('customerByPhone returns null for unknown phone', () async {
      expect(await store.customerByPhone('0000000000'), isNull);
    });

    test('customersAll returns all', () async {
      await store.upsertCustomers([
        core.Customer(id: 'c1', phone: '9801111111', loyaltyPoints: 0, khataBalance: Decimal.zero, totalVisits: 1, totalSpent: Decimal.zero),
        core.Customer(id: 'c2', phone: '9802222222', loyaltyPoints: 0, khataBalance: Decimal.zero, totalVisits: 1, totalSpent: Decimal.zero),
      ]);
      expect(await store.customersAll(), hasLength(2));
    });

    test('wipeCustomers clears all', () async {
      await store.upsertCustomers([
        core.Customer(id: 'c1', phone: '9801111111', loyaltyPoints: 0, khataBalance: Decimal.zero, totalVisits: 1, totalSpent: Decimal.zero),
      ]);
      await store.wipeCustomers();
      expect(await store.customersAll(), isEmpty);
    });

    // ── wipeAll ─────────────────────────────────────────────────────────────

    test('wipeAll clears every mirror table', () async {
      await store.upsertMenuItems([
        core.MenuItem(id: 'mi-1', categoryId: 'cat-1', nameEn: 'A', nameNe: '', price: Decimal.parse('100'), isAvailable: true),
      ]);
      await store.upsertCategories([
        const core.Category(id: 'c1', nameEn: 'X', nameNe: '', sortOrder: 1, isActive: true),
      ]);
      await store.upsertTables([
        core.CafeTable(id: 't1', name: 'T1', capacity: 4, status: core.TableStatus.available, qrToken: 'tok'),
      ]);
      await store.upsertCafeSettings(core.CafeSettings(
        cafeId: 'cafe-1', cafeName: 'X', vatPercentage: Decimal.fromInt(13), currency: 'NPR', timezone: 'Asia/Kathmandu',
      ));
      await store.upsertCustomers([
        core.Customer(id: 'c1', phone: '9801111111', loyaltyPoints: 0, khataBalance: Decimal.zero, totalVisits: 1, totalSpent: Decimal.zero),
      ]);

      await store.wipeAll();

      expect(await store.menuItemsAll(), isEmpty);
      expect(await store.categoriesAll(), isEmpty);
      expect(await store.tablesAll(), isEmpty);
      expect(await store.cafeSettingsGet(), isNull);
      expect(await store.customersAll(), isEmpty);
    });

    test('wipeAll does not touch the outbox or app_meta', () async {
      // Add an outbox entry and a bill number mark
      final outboxStore = DriftOutboxStore(db);
      await outboxStore.add(core.OutboxEntry(
        id: 'oe-1',
        kind: core.OutboxKind.createOrder,
        idempotencyKey: 'idem-1',
        payload: const {},
        createdAt: DateTime.now(),
        billNumber: 'B001',
      ));

      await store.wipeAll();

      // Outbox row must survive
      expect(await outboxStore.pendingCount(), 1);
      // High-water mark must survive
      expect(await outboxStore.lastBillNumber(), 'B001');
    });
  });
}
