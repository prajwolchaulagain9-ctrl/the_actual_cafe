import 'package:decimal/decimal.dart';
import 'package:drift/drift.dart' show driftRuntimeOptions;
import 'package:swadlink_core/swadlink_core.dart' as core;
import 'package:swadlink_db/swadlink_db.dart';
import 'package:test/test.dart';

/// Round-trip fidelity tests for the offline mirrors.
///
/// The mirror's whole job is to hand back a domain object indistinguishable
/// from the one the API produced. Field-by-field tests do not prove that: they
/// only check the fields the schema happens to have, so a column that was never
/// added is a column no test misses. Each test here asserts on a FULLY
/// populated model, which is what makes a dropped field fail loudly.
///
/// Three real defects shipped behind 18 passing mirror tests because this file
/// did not exist:
///   * menu specials were dropped, so offline charged the undiscounted price
///   * cafe pan_number/address/phone/footer were dropped, so an offline receipt
///     was not a valid Nepali tax invoice
///   * khata_balance was hardcoded to zero, telling the cashier every customer
///     owed nothing
void main() {
  setUpAll(() => driftRuntimeOptions.dontWarnAboutMultipleDatabases = true);

  group('mirror round-trip fidelity', () {
    late SwadlinkDatabase db;
    late DriftMirrorStore store;

    setUp(() {
      db = SwadlinkDatabase(openMemoryConnection());
      store = DriftMirrorStore(db);
    });

    tearDown(() async => db.close());

    test('MenuItem survives with every field intact', () async {
      final original = core.MenuItem(
        id: 'mi-1',
        categoryId: 'cat-1',
        nameEn: 'Buff Momo',
        nameNe: 'बफ मम',
        price: Decimal.parse('180.50'),
        isAvailable: true,
        descriptionEn: 'Steamed, ten pieces',
        descriptionNe: 'दस टुक्रा',
        imageUrl: 'https://example.com/momo.jpg',
        isFeatured: true,
        isTodaysSpecial: true,
        specialNote: 'Chef pick',
        specialDiscountType: 'percentage',
        specialDiscountValue: Decimal.parse('20'),
        preparationTimeMins: 25,
      );

      await store.upsertMenuItems([original]);
      final back = (await store.menuItemsAll()).single;

      expect(back.id, original.id);
      expect(back.categoryId, original.categoryId);
      expect(back.nameEn, original.nameEn);
      expect(back.nameNe, original.nameNe);
      expect(back.price, original.price);
      expect(back.isAvailable, original.isAvailable);
      expect(back.descriptionEn, original.descriptionEn);
      expect(back.descriptionNe, original.descriptionNe);
      expect(back.imageUrl, original.imageUrl);
      expect(back.isFeatured, original.isFeatured);
      expect(back.isTodaysSpecial, original.isTodaysSpecial);
      expect(back.specialNote, original.specialNote);
      expect(back.specialDiscountType, original.specialDiscountType);
      expect(back.specialDiscountValue, original.specialDiscountValue);
      expect(back.preparationTimeMins, original.preparationTimeMins);
    });

    test('a discounted item charges the discounted price offline', () async {
      // The defect this closes: Money.effectivePrice returns the FULL price
      // when isTodaysSpecial is false. Dropping the special columns therefore
      // silently overcharges the customer — the receipt total and the server's
      // total disagree, which is exactly what offline billing must never do.
      final special = core.MenuItem(
        id: 'mi-special',
        categoryId: 'cat-1',
        nameEn: 'Discounted Thali',
        nameNe: 'थाली',
        price: Decimal.parse('500'),
        isAvailable: true,
        isTodaysSpecial: true,
        specialDiscountType: 'percentage',
        specialDiscountValue: Decimal.parse('20'),
      );

      expect(special.effectivePrice, Decimal.parse('400'),
          reason: 'sanity-check the source model before mirroring it');

      await store.upsertMenuItems([special]);
      final back = (await store.menuItemsAll()).single;

      expect(back.effectivePrice, Decimal.parse('400'),
          reason: 'mirrored item must price identically to the source');
      expect(back.isDiscounted, isTrue);
    });

    test('a flat-discount special round-trips', () async {
      await store.upsertMenuItems([
        core.MenuItem(
          id: 'mi-flat',
          categoryId: 'cat-1',
          nameEn: 'Flat Off',
          nameNe: 'फ्ल्याट',
          price: Decimal.parse('250'),
          isAvailable: true,
          isTodaysSpecial: true,
          specialDiscountType: 'flat',
          specialDiscountValue: Decimal.parse('50'),
        ),
      ]);

      expect((await store.menuItemsAll()).single.effectivePrice,
          Decimal.parse('200'));
    });

    test('an item with no special is not treated as discounted', () async {
      await store.upsertMenuItems([
        core.MenuItem(
          id: 'mi-plain',
          categoryId: 'cat-1',
          nameEn: 'Plain Tea',
          nameNe: 'चिया',
          price: Decimal.parse('40'),
          isAvailable: true,
        ),
      ]);

      final back = (await store.menuItemsAll()).single;
      expect(back.isTodaysSpecial, isFalse);
      expect(back.specialDiscountValue, isNull);
      expect(back.effectivePrice, Decimal.parse('40'));
      expect(back.isDiscounted, isFalse);
    });

    test('CafeSettings survives with every field intact', () async {
      final original = core.CafeSettings(
        cafeId: 'cafe-1',
        cafeName: 'Himalayan Brew',
        vatPercentage: Decimal.parse('13'),
        currency: 'NPR',
        timezone: 'Asia/Kathmandu',
        cafeNameNe: 'हिमालयन ब्रु',
        address: 'Thamel, Kathmandu',
        phone: '+977-1-4000000',
        email: 'hello@himalayanbrew.np',
        panNumber: '301234567',
        logoUrl: 'https://example.com/logo.png',
        receiptFooterEn: 'Thank you, please visit again',
        receiptFooterNe: 'धन्यवाद',
      );

      await store.upsertCafeSettings(original);
      final back = (await store.cafeSettingsGet())!;

      expect(back.cafeId, original.cafeId);
      expect(back.cafeName, original.cafeName);
      expect(back.vatPercentage, original.vatPercentage);
      expect(back.currency, original.currency);
      expect(back.timezone, original.timezone);
      expect(back.cafeNameNe, original.cafeNameNe);
      expect(back.address, original.address);
      expect(back.phone, original.phone);
      expect(back.email, original.email);
      expect(back.panNumber, original.panNumber);
      expect(back.logoUrl, original.logoUrl);
      expect(back.receiptFooterEn, original.receiptFooterEn);
      expect(back.receiptFooterNe, original.receiptFooterNe);
    });

    test('an offline receipt built from the mirror carries the PAN number',
        () async {
      // A Nepali VAT invoice without a PAN is not a valid tax document, and
      // the offline path exists precisely to print one. This asserts the whole
      // chain: mirror -> CafeSettings -> ReceiptDocument.offline -> header.
      await store.upsertCafeSettings(core.CafeSettings(
        cafeId: 'cafe-1',
        cafeName: 'Himalayan Brew',
        vatPercentage: Decimal.parse('13'),
        currency: 'NPR',
        timezone: 'Asia/Kathmandu',
        address: 'Thamel, Kathmandu',
        phone: '+977-1-4000000',
        panNumber: '301234567',
        receiptFooterEn: 'Thank you',
      ));

      final settings = (await store.cafeSettingsGet())!;
      final doc = core.ReceiptDocument.offline(
        billNumber: 'B20260801-D1-001',
        issuedAt: DateTime.utc(2026, 8, 1, 10),
        settings: settings,
        order: const core.ReceiptOrderInfo(
          id: 'ord-1',
          orderType: 'dine_in',
          paymentStatus: 'paid',
        ),
        lines: [
          core.ReceiptLine(
            sn: 1,
            nameEn: 'Buff Momo',
            quantity: 2,
            unitPrice: Decimal.parse('180'),
            lineTotal: Decimal.parse('360'),
          ),
        ],
      );

      expect(doc.cafe.panNumber, '301234567');
      expect(doc.cafe.address, 'Thamel, Kathmandu');
      expect(doc.cafe.phone, '+977-1-4000000');
      expect(doc.footerEn, 'Thank you');
      expect(doc.totals.vatPercentage, Decimal.parse('13'));
      expect(doc.linesReconcile, isTrue);
    });

    test('a 0%-VAT cafe is mirrored as 0, not silently defaulted to 13',
        () async {
      // Cafes below the VAT threshold must print no tax line at all. A 13%
      // fallback would invent a tax the cafe does not charge.
      await store.upsertCafeSettings(core.CafeSettings(
        cafeId: 'cafe-small',
        cafeName: 'Corner Chiya',
        vatPercentage: Decimal.zero,
        currency: 'NPR',
        timezone: 'Asia/Kathmandu',
      ));

      final back = (await store.cafeSettingsGet())!;
      expect(back.vatPercentage, Decimal.zero);
      expect(back.chargesVat, isFalse);
    });

    test('Customer survives with every field intact, khata included', () async {
      final original = core.Customer(
        id: 'cust-1',
        phone: '9800000000',
        loyaltyPoints: 240,
        khataBalance: Decimal.parse('1250.75'),
        totalVisits: 17,
        totalSpent: Decimal.parse('18400.25'),
        name: 'Sita Rai',
        email: 'sita@example.np',
        userId: 'user-9',
        crmNote: 'Prefers window seat',
      );

      await store.upsertCustomers([original]);
      final back = (await store.customerByPhone('9800000000'))!;

      expect(back.id, original.id);
      expect(back.phone, original.phone);
      expect(back.loyaltyPoints, original.loyaltyPoints);
      expect(back.khataBalance, original.khataBalance);
      expect(back.totalVisits, original.totalVisits);
      expect(back.totalSpent, original.totalSpent);
      expect(back.name, original.name);
      expect(back.email, original.email);
      expect(back.userId, original.userId);
      expect(back.crmNote, original.crmNote);
    });

    test('a customer in debt is not reported as owing nothing', () async {
      // The defect this closes: khataBalance was hardcoded to zero on read, so
      // a cashier settling to khata saw a clean slate for a customer deep in
      // credit. A stale balance is acceptable and warned about; a fabricated
      // zero is not.
      await store.upsertCustomers([
        core.Customer(
          id: 'cust-debt',
          phone: '9811111111',
          loyaltyPoints: 0,
          khataBalance: Decimal.parse('4500'),
          totalVisits: 3,
          totalSpent: Decimal.parse('9000'),
        ),
      ]);

      final back = (await store.customerByPhone('9811111111'))!;
      expect(back.khataBalance, Decimal.parse('4500'));
      expect(back.owesMoney, isTrue);
      expect(
        core.OfflinePaymentPolicy.warningFor(core.PaymentMethod.khata),
        isNotNull,
        reason: 'the stale-balance warning is what makes a mirrored '
            'balance safe to show',
      );
    });

    test('CafeTable survives with every field intact', () async {
      final original = core.CafeTable(
        id: 'tbl-1',
        name: 'T-12',
        capacity: 6,
        status: core.TableStatus.occupied,
        qrToken: 'qr-abc123',
        floor: 'Rooftop',
        assignedStaffId: 'staff-3',
        assignedStaffName: 'Bikash',
      );

      await store.upsertTables([original]);
      final back = (await store.tablesAll()).single;

      expect(back.id, original.id);
      expect(back.name, original.name);
      expect(back.capacity, original.capacity,
          reason: 'capacity was previously hardcoded to 4');
      expect(back.status, original.status);
      expect(back.qrToken, original.qrToken);
      expect(back.floor, original.floor);
      expect(back.assignedStaffId, original.assignedStaffId);
      expect(back.assignedStaffName, original.assignedStaffName);
    });

    test('Category preserves isActive so hidden ones stay hidden', () async {
      await store.upsertCategories([
        const core.Category(
          id: 'cat-on',
          nameEn: 'Drinks',
          nameNe: 'पेय',
          sortOrder: 1,
          isActive: true,
        ),
        const core.Category(
          id: 'cat-off',
          nameEn: 'Retired Specials',
          nameNe: 'पुरानो',
          sortOrder: 2,
          isActive: false,
        ),
      ]);

      final all = await store.categoriesAll();
      expect(all.firstWhere((c) => c.id == 'cat-on').isActive, isTrue);
      expect(all.firstWhere((c) => c.id == 'cat-off').isActive, isFalse,
          reason: 'isActive was previously hardcoded to true, so a '
              'deactivated category still rendered in the offline POS');
    });

    test('Decimal precision is exact, with no floating-point drift', () async {
      // Money is Decimal(10,2) server-side and must never become a double.
      await store.upsertCustomers([
        core.Customer(
          id: 'cust-precise',
          phone: '9822222222',
          loyaltyPoints: 0,
          khataBalance: Decimal.parse('0.07'),
          totalVisits: 1,
          totalSpent: Decimal.parse('1234567.89'),
        ),
      ]);

      final back = (await store.customerByPhone('9822222222'))!;
      expect(back.khataBalance.toString(), '0.07');
      expect(back.totalSpent.toString(), '1234567.89');
      expect(back.khataBalance + Decimal.parse('0.01'),
          Decimal.parse('0.08'));
    });

    test('wipeAll clears mirrors but leaves the outbox untouched', () async {
      final outbox = DriftOutboxStore(db);
      await outbox.add(core.OutboxEntry(
        id: 'ord-keep',
        kind: core.OutboxKind.settleOrder,
        idempotencyKey: 'D1-pay-keep',
        payload: const {'payment_method': 'cash'},
        createdAt: DateTime.utc(2026, 8, 1, 10),
        billNumber: 'B20260801-D1-001',
      ));
      await store.upsertMenuItems([
        core.MenuItem(
          id: 'mi-x',
          categoryId: 'cat-1',
          nameEn: 'X',
          nameNe: 'X',
          price: Decimal.parse('10'),
          isAvailable: true,
        ),
      ]);

      await store.wipeAll();

      expect(await store.menuItemsAll(), isEmpty);
      expect(await outbox.pendingCount(), 1,
          reason: 'a mirror refresh must never discard queued money');
      expect(await outbox.lastBillNumber(), 'B20260801-D1-001');
    });
  });
}
