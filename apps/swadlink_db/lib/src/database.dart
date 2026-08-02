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

  // Today's-special pricing. Money.effectivePrice returns the UNDISCOUNTED
  // price when isTodaysSpecial is false, so dropping these three columns
  // silently overcharges every discounted item while offline.
  BoolColumn get isFeatured =>
      boolean().named('is_featured').withDefault(const Constant(false))();
  BoolColumn get isTodaysSpecial =>
      boolean().named('is_todays_special').withDefault(const Constant(false))();
  TextColumn get specialNote => text().nullable().named('special_note')();
  TextColumn get specialDiscountType =>
      text().nullable().named('special_discount_type')();
  TextColumn get specialDiscountValue => text()
      .map(const DecimalConverter())
      .nullable()
      .named('special_discount_value')();
  IntColumn get preparationTimeMins => integer()
      .named('preparation_time_mins')
      .withDefault(const Constant(10))();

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
  // Without this, a deactivated category still renders in the offline POS.
  BoolColumn get isActive =>
      boolean().named('is_active').withDefault(const Constant(true))();
  IntColumn get updatedAt => integer().named('updated_at')();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('CafeTablesData')
class CafeTables extends Table {
  TextColumn get id => text()();
  TextColumn get label => text()();
  TextColumn get status => text()();
  IntColumn get capacity => integer().withDefault(const Constant(4))();
  TextColumn get qrToken => text().nullable().named('qr_token')();
  TextColumn get floor => text().nullable()();
  TextColumn get assignedStaffId =>
      text().nullable().named('assigned_staff_id')();
  TextColumn get assignedStaffName =>
      text().nullable().named('assigned_staff_name')();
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

  // ReceiptDocument.offline() reads every one of these when it builds the
  // receipt header (see receipt.dart ReceiptCafe + footerEn). pan_number in
  // particular is legally required on a Nepali VAT invoice, so an offline
  // receipt printed without it is not a valid tax document.
  TextColumn get cafeNameNe => text().nullable().named('cafe_name_ne')();
  TextColumn get address => text().nullable()();
  TextColumn get phone => text().nullable()();
  TextColumn get email => text().nullable()();
  TextColumn get panNumber => text().nullable().named('pan_number')();
  TextColumn get logoUrl => text().nullable().named('logo_url')();
  TextColumn get receiptFooterEn =>
      text().nullable().named('receipt_footer_en')();
  TextColumn get receiptFooterNe =>
      text().nullable().named('receipt_footer_ne')();
  TextColumn get timezone =>
      text().withDefault(const Constant('Asia/Kathmandu'))();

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

  // Khata is an offline-permitted payment method. OfflinePaymentPolicy warns
  // the cashier this balance may be STALE — a hardcoded zero instead tells
  // them every customer owes nothing, which is worse than a stale number.
  TextColumn get khataBalance => text()
      .map(const DecimalConverter())
      .named('khata_balance')
      .withDefault(const Constant('0'))();
  TextColumn get userId => text().nullable().named('user_id')();
  TextColumn get crmNote => text().nullable().named('crm_note')();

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
