import 'package:decimal/decimal.dart';
import 'package:drift/drift.dart';
import 'package:swadlink_core/swadlink_core.dart' as core;
import 'package:swadlink_db/src/database.dart';

/// Durable offline mirror for menu, table, settings and customer data.
///
/// Each mirror is a wipeable cache of server state. A corrupt mirror is
/// recoverable by calling [wipeMenu], [wipeTables], [wipeCafeSettings] or
/// [wipeCustomers] and re-fetching. Unlike the outbox, there is no money
/// at risk in a mirror row.
///
/// All upserts use [InsertMode.insertOrReplace] so repeated syncs are
/// idempotent and the caller does not need to diff.
class DriftMirrorStore {
  DriftMirrorStore(this._db);

  final SwadlinkDatabase _db;

  // ── Menu Items ──────────────────────────────────────────────────────────

  Future<void> upsertMenuItems(List<core.MenuItem> items) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _db.batch((b) {
      for (final item in items) {
        b.insert(
          _db.menuItems,
          MenuItemsCompanion.insert(
            id: item.id,
            categoryId: item.categoryId,
            name: item.nameEn,
            nameNe: Value(item.nameNe.isEmpty ? null : item.nameNe),
            description: Value(item.descriptionEn),
            descriptionNe: Value(item.descriptionNe),
            price: item.price,
            imageUrl: Value(item.imageUrl),
            isAvailable: item.isAvailable,
            isFeatured: Value(item.isFeatured),
            isTodaysSpecial: Value(item.isTodaysSpecial),
            specialNote: Value(item.specialNote),
            specialDiscountType: Value(item.specialDiscountType),
            specialDiscountValue: Value(item.specialDiscountValue),
            preparationTimeMins: Value(item.preparationTimeMins),
            updatedAt: now,
          ),
          mode: InsertMode.insertOrReplace,
        );
      }
    });
  }

  Future<List<core.MenuItem>> menuItemsAll() async {
    final rows = await _db.select(_db.menuItems).get();
    return rows.map(_menuItemFromRow).toList();
  }

  Future<List<core.MenuItem>> menuItemsByCategory(String categoryId) async {
    final query = _db.select(_db.menuItems)
      ..where((t) => t.categoryId.equals(categoryId));
    final rows = await query.get();
    return rows.map(_menuItemFromRow).toList();
  }

  Future<void> wipeMenuItems() => _db.delete(_db.menuItems).go();

  core.MenuItem _menuItemFromRow(MenuItemsData r) => core.MenuItem(
        id: r.id,
        categoryId: r.categoryId,
        nameEn: r.name,
        nameNe: r.nameNe ?? '',
        price: r.price,
        isAvailable: r.isAvailable,
        descriptionEn: r.description,
        descriptionNe: r.descriptionNe,
        imageUrl: r.imageUrl,
        isFeatured: r.isFeatured,
        isTodaysSpecial: r.isTodaysSpecial,
        specialNote: r.specialNote,
        specialDiscountType: r.specialDiscountType,
        specialDiscountValue: r.specialDiscountValue,
        preparationTimeMins: r.preparationTimeMins,
      );

  // ── Categories ──────────────────────────────────────────────────────────

  Future<void> upsertCategories(List<core.Category> categories) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _db.batch((b) {
      for (final cat in categories) {
        b.insert(
          _db.cafeCategories,
          CafeCategoriesCompanion.insert(
            id: cat.id,
            name: cat.nameEn,
            nameNe: Value(cat.nameNe.isEmpty ? null : cat.nameNe),
            position: cat.sortOrder,
            isActive: Value(cat.isActive),
            updatedAt: now,
          ),
          mode: InsertMode.insertOrReplace,
        );
      }
    });
  }

  Future<List<core.Category>> categoriesAll() async {
    final query = _db.select(_db.cafeCategories)
      ..orderBy([(t) => OrderingTerm(expression: t.position)]);
    final rows = await query.get();
    return rows.map(_categoryFromRow).toList();
  }

  Future<void> wipeCategories() => _db.delete(_db.cafeCategories).go();

  core.Category _categoryFromRow(CafeCategoriesData r) => core.Category(
        id: r.id,
        nameEn: r.name,
        nameNe: r.nameNe ?? '',
        sortOrder: r.position,
        isActive: r.isActive,
      );

  // ── Tables ──────────────────────────────────────────────────────────────

  Future<void> upsertTables(List<core.CafeTable> tables) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _db.batch((b) {
      for (final t in tables) {
        b.insert(
          _db.cafeTables,
          CafeTablesCompanion.insert(
            id: t.id,
            label: t.name,
            status: t.status.wire,
            capacity: Value(t.capacity),
            qrToken: Value(t.qrToken),
            floor: Value(t.floor),
            assignedStaffId: Value(t.assignedStaffId),
            assignedStaffName: Value(t.assignedStaffName),
            updatedAt: now,
          ),
          mode: InsertMode.insertOrReplace,
        );
      }
    });
  }

  Future<List<core.CafeTable>> tablesAll() async {
    final rows = await _db.select(_db.cafeTables).get();
    return rows.map(_tableFromRow).toList();
  }

  Future<void> wipeTables() => _db.delete(_db.cafeTables).go();

  core.CafeTable _tableFromRow(CafeTablesData r) => core.CafeTable(
        id: r.id,
        name: r.label,
        capacity: r.capacity,
        status: core.TableStatus.fromWire(r.status),
        qrToken: r.qrToken ?? '',
        floor: r.floor,
        assignedStaffId: r.assignedStaffId,
        assignedStaffName: r.assignedStaffName,
      );

  // ── Cafe Settings ────────────────────────────────────────────────────────

  Future<void> upsertCafeSettings(core.CafeSettings settings) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _db.into(_db.cafeSettings).insert(
          CafeSettingsCompanion.insert(
            id: settings.cafeId,
            cafeName: settings.cafeName,
            currency: settings.currency,
            serviceChargePercent: const Value(null),
            taxPercent: Value(settings.vatPercentage),
            cafeNameNe: Value(settings.cafeNameNe),
            address: Value(settings.address),
            phone: Value(settings.phone),
            email: Value(settings.email),
            panNumber: Value(settings.panNumber),
            logoUrl: Value(settings.logoUrl),
            receiptFooterEn: Value(settings.receiptFooterEn),
            receiptFooterNe: Value(settings.receiptFooterNe),
            timezone: Value(settings.timezone),
            updatedAt: now,
          ),
          mode: InsertMode.insertOrReplace,
        );
  }

  /// The mirror holds settings for the one cafe this device bills for.
  ///
  /// Ordered by [updatedAt] and limited to one row rather than using
  /// `getSingleOrNull`, which throws if a second cafe's settings were ever
  /// written (an admin account switching branches would do exactly that).
  Future<core.CafeSettings?> cafeSettingsGet() async {
    final query = _db.select(_db.cafeSettings)
      ..orderBy([
        (t) => OrderingTerm(expression: t.updatedAt, mode: OrderingMode.desc),
      ])
      ..limit(1);
    final row = await query.getSingleOrNull();
    if (row == null) return null;
    return core.CafeSettings(
      cafeId: row.id,
      cafeName: row.cafeName,
      // Falling back to 13 would invent a tax rate for a 0%-VAT cafe, so the
      // stored value is used as-is; the column is only null if never synced.
      vatPercentage: row.taxPercent ?? Decimal.zero,
      currency: row.currency,
      timezone: row.timezone,
      cafeNameNe: row.cafeNameNe,
      address: row.address,
      phone: row.phone,
      email: row.email,
      panNumber: row.panNumber,
      logoUrl: row.logoUrl,
      receiptFooterEn: row.receiptFooterEn,
      receiptFooterNe: row.receiptFooterNe,
    );
  }

  Future<void> wipeCafeSettings() => _db.delete(_db.cafeSettings).go();

  // ── Customers ────────────────────────────────────────────────────────────

  Future<void> upsertCustomers(List<core.Customer> customers) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _db.batch((b) {
      for (final c in customers) {
        b.insert(
          _db.customers,
          CustomersCompanion.insert(
            id: c.id,
            phone: c.phone,
            name: Value(c.name),
            email: Value(c.email),
            points: Value(c.loyaltyPoints),
            totalVisits: Value(c.totalVisits),
            lifetimeSpend: Value(c.totalSpent),
            khataBalance: Value(c.khataBalance),
            userId: Value(c.userId),
            crmNote: Value(c.crmNote),
            updatedAt: now,
          ),
          mode: InsertMode.insertOrReplace,
        );
      }
    });
  }

  Future<core.Customer?> customerByPhone(String phone) async {
    final row = await (_db.select(_db.customers)
          ..where((t) => t.phone.equals(phone)))
        .getSingleOrNull();
    return row == null ? null : _customerFromRow(row);
  }

  Future<List<core.Customer>> customersAll() async {
    final rows = await _db.select(_db.customers).get();
    return rows.map(_customerFromRow).toList();
  }

  Future<void> wipeCustomers() => _db.delete(_db.customers).go();

  /// The mirrored customer.
  ///
  /// [core.Customer.khataBalance] is the balance as of the last sync. It may be
  /// stale — `OfflinePaymentPolicy.warningFor(khata)` is what tells the cashier
  /// so. Returning a hardcoded zero here would instead assert that the customer
  /// owes nothing, which is a stronger and more dangerous claim than "stale".
  core.Customer _customerFromRow(CustomersData r) => core.Customer(
        id: r.id,
        phone: r.phone,
        name: r.name,
        email: r.email,
        loyaltyPoints: r.points,
        totalVisits: r.totalVisits,
        totalSpent: r.lifetimeSpend,
        khataBalance: r.khataBalance,
        userId: r.userId,
        crmNote: r.crmNote,
      );

  // ── Wipe everything ──────────────────────────────────────────────────────

  /// Wipes all mirror tables. Use before a full re-fetch from the server.
  /// The outbox and app_meta tables are never touched.
  ///
  /// Runs in a transaction, sequentially: a partial wipe would leave the POS
  /// showing menu items whose category no longer exists. `Future.wait` would
  /// also interleave five statements on the single underlying SQLite
  /// connection, which drift serialises anyway — so it buys no parallelism.
  Future<void> wipeAll() async {
    await _db.transaction(() async {
      await wipeMenuItems();
      await wipeCategories();
      await wipeTables();
      await wipeCafeSettings();
      await wipeCustomers();
    });
  }

  /// Fetches all reference data from the server and writes it to the mirror.
  Future<void> refreshAll(core.ApiClient api) async {
    final menu = core.MenuService(api);
    final tables = core.TableService(api);
    final cafe = core.CafeService(api);
    final customers = core.CustomerService(api);

    final cats = await menu.categories();
    final items = await menu.items();
    final tbls = await tables.list();
    final settings = await cafe.settings();
    final custs = await customers.list();

    await upsertCategories(cats);
    await upsertMenuItems(items);
    await upsertTables(tbls);
    await upsertCafeSettings(settings);
    await upsertCustomers(custs);
  }
}
