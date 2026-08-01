import 'package:drift/drift.dart';
import 'package:decimal/decimal.dart';

part 'database.g.dart';

class DecimalConverter extends TypeConverter<Decimal, String> {
  const DecimalConverter();
  @override
  Decimal fromSql(String fromDb) => Decimal.parse(fromDb);
  @override
  String toSql(Decimal value) => value.toString();
}

// IMPORTANT: NEVER drop or recreate this table in migrations — it is money-critical.
// Even parked entries represent bills that were taken from customers.
@TableIndex(name: 'outbox_pending_idx', columns: {#state, #createdAt, #seq})
class OutboxRows extends Table {
  TextColumn get id => text()();
  IntColumn get seq => integer().autoIncrement()();
  TextColumn get kind => text()();
  TextColumn get idempotencyKey => text().named('idempotency_key')();
  TextColumn get payload => text()();
  IntColumn get createdAt => integer().named('created_at')();
  TextColumn get state => text()();
  IntColumn get attempts => integer().withDefault(const Constant(0))();
  IntColumn get lastAttemptAt => integer().nullable().named('last_attempt_at')();
  TextColumn get lastError => text().nullable().named('last_error')();
  TextColumn get orderId => text().nullable().named('order_id')();
  TextColumn get billNumber => text().nullable().named('bill_number')();
  TextColumn get serverOrderId => text().nullable().named('server_order_id')();

  // NOTE: autoIncrement() on `seq` makes it the implicit PK.
  // `id` is the device-local identifier; we enforce uniqueness via uniqueKeys.
  @override
  List<Set<Column>> get uniqueKeys => [{id}];

  @override
  String get tableName => 'outbox_entries';
}

class AppMeta extends Table {
  TextColumn get key => text()();
  TextColumn get value => text()();

  @override
  Set<Column> get primaryKey => {key};
}

@DataClassName('MenuItemsData')
class MenuItems extends Table {
  TextColumn get id => text()();
  TextColumn get categoryId => text().named('category_id')();
  TextColumn get name => text()();
  TextColumn get nameNe => text().nullable().named('name_ne')();
  TextColumn get description => text().nullable()();
  TextColumn get descriptionNe => text().nullable().named('description_ne')();
  TextColumn get price => text().map(const DecimalConverter())();
  TextColumn get imageUrl => text().nullable().named('image_url')();
  BoolColumn get isAvailable => boolean().named('is_available')();
  IntColumn get updatedAt => integer().named('updated_at')();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('CafeCategoriesData')
class CafeCategories extends Table {
  TextColumn get id => text()();
  TextColumn get name => text()();
  TextColumn get nameNe => text().nullable().named('name_ne')();
  IntColumn get position => integer()();
  IntColumn get updatedAt => integer().named('updated_at')();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('CafeTablesData')
class CafeTables extends Table {
  TextColumn get id => text()();
  TextColumn get label => text()();
  TextColumn get status => text()();
  IntColumn get updatedAt => integer().named('updated_at')();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('CafeSettingsData')
class CafeSettings extends Table {
  TextColumn get id => text()();
  TextColumn get cafeName => text().named('cafe_name')();
  TextColumn get currency => text()();
  TextColumn get serviceChargePercent => text().map(const DecimalConverter()).nullable().named('service_charge_percent')();
  TextColumn get taxPercent => text().map(const DecimalConverter()).nullable().named('tax_percent')();
  IntColumn get updatedAt => integer().named('updated_at')();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('CustomersData')
class Customers extends Table {
  TextColumn get id => text()();
  TextColumn get phone => text()();
  TextColumn get name => text().nullable()();
  TextColumn get email => text().nullable()();
  IntColumn get points => integer().withDefault(const Constant(0))();
  IntColumn get totalVisits => integer().named('total_visits').withDefault(const Constant(0))();
  TextColumn get lifetimeSpend => text().map(const DecimalConverter()).named('lifetime_spend').withDefault(const Constant('0'))();
  IntColumn get updatedAt => integer().named('updated_at')();

  @override
  Set<Column> get primaryKey => {id};
}

@DriftDatabase(tables: [OutboxRows, AppMeta, MenuItems, CafeCategories, CafeTables, CafeSettings, Customers])
class SwadlinkDatabase extends _$SwadlinkDatabase {
  SwadlinkDatabase(super.e);

  @override
  int get schemaVersion => 1;
}
