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
        isActive: true,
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
        capacity: 4, // not stored in mirror; offline UI doesn't need capacity
        status: core.TableStatus.fromWire(r.status),
        qrToken: '', // not needed offline
      );

  // ── Cafe Settings ────────────────────────────────────────────────────────

  Future<void> upsertCafeSettings(core.CafeSettings settings) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _db.into(_db.cafeSettings).insert(
          CafeSettingsCompanion.insert(
            id: settings.cafeId,
            cafeName: settings.cafeName,
            currency: settings.currency,
            serviceChargePercent: Value(null),
            taxPercent: Value(settings.vatPercentage),
            updatedAt: now,
          ),
          mode: InsertMode.insertOrReplace,
        );
  }

  Future<core.CafeSettings?> cafeSettingsGet() async {
    final row = await _db.select(_db.cafeSettings).getSingleOrNull();
    if (row == null) return null;
    return core.CafeSettings(
      cafeId: row.id,
      cafeName: row.cafeName,
      vatPercentage: row.taxPercent ?? Decimal.fromInt(13),
      currency: row.currency,
      timezone: 'Asia/Kathmandu',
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

  core.Customer _customerFromRow(CustomersData r) => core.Customer(
        id: r.id,
        phone: r.phone,
        name: r.name,
        email: r.email,
        loyaltyPoints: r.points,
        totalVisits: r.totalVisits,
        totalSpent: r.lifetimeSpend,
        khataBalance: Decimal.zero, // not stored in mirror; full CRM is online-only
      );

  // ── Wipe everything ──────────────────────────────────────────────────────

  /// Wipes all mirror tables. Use before a full re-fetch from the server.
  /// The outbox and app_meta tables are never touched.
  Future<void> wipeAll() async {
    await Future.wait([
      wipeMenuItems(),
      wipeCategories(),
      wipeTables(),
      wipeCafeSettings(),
      wipeCustomers(),
    ]);
  }
}
