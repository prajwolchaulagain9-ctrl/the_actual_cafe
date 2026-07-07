import asyncio
import random
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, or_, select

from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.utils.plans import trial_expires_at
from app.models.domain import (
    Cafe,
    CafeBrand,
    CafeSettings,
    Category,
    Customer,
    Discount,
    DiscountType,
    Inventory,
    StreakMilestone,
    LoyaltyLedger,
    LoyaltyLedgerType,
    LoyaltyRule,
    MenuItem,
    Order,
    OrderItem,
    OrderItemStatus,
    OrderStatus,
    OrderType,
    PaymentMethod,
    PaymentStatus,
    Review,
    ReviewStatus,
    Table,
    TableStatus,
    User,
    UserRole,
)

PASSWORD = "demo1234"
VAT_RATE = Decimal("0.13")
DEMO_CAFE_SLUG = "himalayan-java-house"
DEMO_CAFE_LOGIN_TOKEN = "himalayan-java-house-x8f9a1b2"
MY_CAFE_LOGIN_TOKEN = "my-cafe-s2k4v7p9"


CAFE = {
    "name": "Himalayan Java House",
    "name_ne": "हिमालयन जाभा हाउस",
    "description": "Mountain-sourced single-origin coffee, Newari-inspired bites, and warm Himalayan hospitality in the heart of Thamel.",
    "address": "Thamel Marg, Kathmandu 44600",
    "phone": "9801000001",
    "email": "hello@himalayanjava.demo",
    "image_url": "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=1200",
    "owner": ("Aarav Shrestha", "owner@swadlink.com"),
    "staff": [("Maya Gurung", "waiter@swadlink.com"), ("Nischal Rai", "kitchen@swadlink.com"), ("Sita Sharma", "waiter2@swadlink.com")],
    "categories": [
        ("Mountain Brews", "माउन्टेन ब्रु"),
        ("Himalayan Bites", "हिमाली खाजा"),
        ("Bakery", "बेकरी"),
        ("Cold Peaks", "चिसो पेय"),
    ],
    "items": [
        ("Mountain Brews", "Everest Espresso", "एभरेस्ट एस्प्रेसो", "Rich double-shot from high-altitude Nepal beans. Bold and earthy.", 280, "https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=800"),
        ("Mountain Brews", "Annapurna Pour Over", "अन्नपूर्ण पोर ओभर", "Single-origin Nepal filter coffee. Bright citrus notes, clean finish.", 320, "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&q=80&w=800"),
        ("Mountain Brews", "Himalayan Honey Latte", "हिमाली मह लाटे", "Espresso, steamed milk, and local Mustang honey. Naturally sweet.", 310, "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&q=80&w=800"),
        ("Himalayan Bites", "Buff Choila Toast", "बफ छोइला टोस्ट", "Spiced Newari buff choila on crisp house-baked toast with pickled radish.", 390, "https://images.unsplash.com/photo-1546039907-7fa05f864c02?auto=format&fit=crop&q=80&w=800"),
        ("Himalayan Bites", "Masala Egg Roll", "मसला एग रोल", "Soft roti wrapped around spiced scrambled egg, tomato chutney.", 260, "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&q=80&w=800"),
        ("Himalayan Bites", "Buckwheat Pancake Stack", "फापर प्यानकेक", "Traditional Himalayan buckwheat pancakes with local honey and fruit.", 420, "https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&q=80&w=800"),
        ("Bakery", "Cardamom Kheer Croissant", "एलाइची खिर क्रोसाँ", "Flaky croissant filled with rice pudding-inspired cream. Warmed to order.", 230, "https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&q=80&w=800"),
        ("Bakery", "Cinnamon Swirl", "दालचिनी स्वर्ल", "Buttery pastry with cinnamon sugar and espresso drizzle.", 190, "https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&q=80&w=800"),
        ("Cold Peaks", "Iced Himalayan Mocha", "आइस हिमाली मोका", "Cold espresso, local dark chocolate, milk, and ice. Rich and refreshing.", 360, "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=800"),
        ("Cold Peaks", "Tulsi Lemon Cooler", "तुलसी कागती कुलर", "Fresh holy basil, lemon, ginger, and sparkling water. Caffeine-free.", 220, "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800"),
    ],
}

CUSTOMERS = [
    ("Riya Karki", "customer.riya@swadlink.com", "9810000001"),
    ("Prabin Adhikari", "customer.prabin@swadlink.com", "9810000002"),
    ("Nima Sherpa", "customer.nima@swadlink.com", "9810000003"),
    ("Anu Thapa", "customer.anu@swadlink.com", "9810000004"),
    ("Sujal Basnet", "customer.sujal@swadlink.com", "9810000005"),
    ("Mina Rai", "customer.mina@swadlink.com", "9810000006"),
]

MY_CAFE = {
    "name": "MyCafe",
    "name_ne": "माइ क्याफे",
    "description": "A neighborhood cafe demo with branch management, expenses, and customer tracking enabled.",
    "address": "Putalisadak, Kathmandu 44600",
    "phone": "9802000001",
    "email": "prajwolchaulagain660@gmail.com",
    "image_url": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&q=80&w=1200",
    "owner": ("Prajwol Chaulagain", "prajwolchaulagain660@gmail.com"),
    "branch_admin": ("Swadlink Onr", "swadlink.onr@swadlink.com"),
    "customers": [
        ("Swadlink Onr", "swadlink.onr.customer@swadlink.com", "9811000001"),
        ("Rohit Shakya", "rohit.shakya@swadlink.com", "9811000002"),
        ("Anisha Bista", "anisha.bista@swadlink.com", "9811000003"),
    ],
}

REVIEW_COMMENTS = [
    "Great service and the coffee tasted fresh.",
    "The QR ordering flow was fast and easy.",
    "Loved the ambience. Food arrived hot.",
    "Good menu variety and friendly staff.",
    "The rewards points make me want to come back.",
]


async def get_or_create_user(db, *, name: str, email: str, role: UserRole, phone: str | None = None, cafe_id=None) -> User:
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user:
        user.name = name
        user.role = role
        user.phone = phone or user.phone
        user.password_hash = hash_password(PASSWORD)
        user.is_active = True
        user.failed_login_attempts = 0
        user.locked_until = None
        if cafe_id is not None:
            user.cafe_id = cafe_id
        return user
    user = User(
        name=name,
        email=email,
        password_hash=hash_password(PASSWORD),
        role=role,
        phone=phone,
        cafe_id=cafe_id,
        is_active=True,
        last_login_at=datetime.now(UTC) - timedelta(days=random.randint(1, 10)),
    )
    db.add(user)
    await db.flush()
    return user


async def _ensure_brand(db, *, cafe: Cafe, owner_user: User | None = None) -> CafeBrand:
    brand = (await db.execute(select(CafeBrand).where(CafeBrand.slug == cafe.slug))).scalar_one_or_none()
    if not brand:
        brand = CafeBrand(id=cafe.id, name=cafe.name, slug=cafe.slug, owner_user_id=owner_user.id if owner_user else None)
        db.add(brand)
        await db.flush()
    elif brand.owner_user_id is None and owner_user is not None:
        brand.owner_user_id = owner_user.id
    cafe.brand_id = brand.id
    return brand


async def seed_cafe(db, platform_admin: User) -> Cafe:
    brand = (await db.execute(select(CafeBrand).where(CafeBrand.slug == DEMO_CAFE_SLUG))).scalar_one_or_none()
    if not brand:
        brand = CafeBrand(name=CAFE["name"], slug=DEMO_CAFE_SLUG)
        db.add(brand)
        await db.flush()

    cafe = (await db.execute(select(Cafe).where(Cafe.slug == DEMO_CAFE_SLUG))).scalar_one_or_none()
    if not cafe:
        cafe = Cafe(
            name=CAFE["name"],
            slug=DEMO_CAFE_SLUG,
            admin_login_token=DEMO_CAFE_LOGIN_TOKEN,
            brand_id=brand.id,
            is_active=True,
            plan_tier="trial",
            plan_expires_at=trial_expires_at(),
        )
        db.add(cafe)
        await db.flush()

    owner_name, owner_email = CAFE["owner"]
    owner = await get_or_create_user(db, name=owner_name, email=owner_email, role=UserRole.cafe_owner, cafe_id=cafe.id)
    await _ensure_brand(db, cafe=cafe, owner_user=owner)
    for index, (staff_name, staff_email) in enumerate(CAFE["staff"]):
        role = UserRole.waiter if index == 0 else (UserRole.kitchen_staff if index == 1 else UserRole.waiter)
        await get_or_create_user(db, name=staff_name, email=staff_email, role=role, cafe_id=cafe.id)

    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == cafe.id))).scalar_one_or_none()
    if not settings:
        db.add(
            CafeSettings(
                cafe_id=cafe.id,
                cafe_name=CAFE["name"],
                cafe_name_ne=CAFE["name_ne"],
                description=CAFE["description"],
                address=CAFE["address"],
                phone=CAFE["phone"][:10],
                email=CAFE["email"],
                image_url=CAFE["image_url"],
                receipt_footer_en="Thank you for visiting. Scan your receipt QR to earn rewards.",
            )
        )

    category_map = {}
    for index, (name_en, name_ne) in enumerate(CAFE["categories"], start=1):
        category = (await db.execute(select(Category).where(Category.cafe_id == cafe.id, Category.name_en == name_en))).scalar_one_or_none()
        if not category:
            category = Category(name_en=name_en, name_ne=name_ne, sort_order=index, is_active=True, cafe_id=cafe.id)
            db.add(category)
            await db.flush()
        category_map[name_en] = category

    for category_name, name_en, name_ne, description, price, image_url in CAFE["items"]:
        exists = (await db.execute(select(MenuItem).where(MenuItem.cafe_id == cafe.id, MenuItem.name_en == name_en))).scalar_one_or_none()
        if exists:
            continue
        db.add(
            MenuItem(
                cafe_id=cafe.id,
                category_id=category_map[category_name].id,
                name_en=name_en,
                name_ne=name_ne,
                description_en=description,
                description_ne=description,
                price=Decimal(str(price)),
                image_url=image_url,
                is_available=True,
                is_featured=random.choice([True, False]),
                preparation_time_mins=random.choice([8, 10, 12, 15]),
                created_by=platform_admin.id,
            )
        )

    for table_number in range(1, 9):
        name = f"T-{table_number:02d}"
        exists = (await db.execute(select(Table).where(Table.cafe_id == cafe.id, Table.name == name))).scalar_one_or_none()
        if not exists:
            db.add(
                Table(
                    cafe_id=cafe.id,
                    name=name,
                    capacity=random.choice([2, 4, 4, 6]),
                    floor="Main" if table_number <= 5 else "Patio",
                    status=random.choice([TableStatus.available, TableStatus.available, TableStatus.occupied, TableStatus.cleaning]),
                    qr_token=secrets.token_hex(16),
                )
            )

    inventory_names = [
        ("Arabica Beans", "kg", 18, 5, 1200),
        ("Milk", "L", 22, 8, 110),
        ("Chicken", "kg", 9, 3, 520),
        ("Packaging Cups", "pcs", 420, 100, 8),
        ("Local Honey", "kg", 6, 2, 850),
    ]
    if not (await db.execute(select(Inventory).where(Inventory.cafe_id == cafe.id).limit(1))).scalar_one_or_none():
        for name, unit, stock, threshold, cost in inventory_names:
            db.add(
                Inventory(
                    cafe_id=cafe.id,
                    name=name,
                    unit=unit,
                    current_stock=Decimal(str(stock)),
                    min_threshold=Decimal(str(threshold)),
                    cost_per_unit=Decimal(str(cost)),
                )
            )

    return cafe


async def seed_my_cafe(db, platform_admin: User) -> Cafe:
    brand = (await db.execute(select(CafeBrand).where(CafeBrand.slug == "mycafe"))).scalar_one_or_none()
    if not brand:
        brand = CafeBrand(name=MY_CAFE["name"], slug="mycafe")
        db.add(brand)
        await db.flush()

    cafe = (await db.execute(select(Cafe).where(Cafe.slug == "mycafe"))).scalar_one_or_none()
    if not cafe:
        cafe = Cafe(
            name=MY_CAFE["name"],
            slug="mycafe",
            admin_login_token=MY_CAFE_LOGIN_TOKEN,
            brand_id=brand.id,
            is_active=True,
            plan_tier="trial",
            plan_expires_at=trial_expires_at(),
        )
        db.add(cafe)
        await db.flush()

    owner_name, owner_email = MY_CAFE["owner"]
    owner = await get_or_create_user(db, name=owner_name, email=owner_email, role=UserRole.cafe_owner, cafe_id=cafe.id)
    await _ensure_brand(db, cafe=cafe, owner_user=owner)

    branch_admin_name, branch_admin_email = MY_CAFE["branch_admin"]
    await get_or_create_user(db, name=branch_admin_name, email=branch_admin_email, role=UserRole.branch_admin, cafe_id=cafe.id)

    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == cafe.id))).scalar_one_or_none()
    if not settings:
        db.add(
            CafeSettings(
                cafe_id=cafe.id,
                cafe_name=MY_CAFE["name"],
                cafe_name_ne=MY_CAFE["name_ne"],
                description=MY_CAFE["description"],
                address=MY_CAFE["address"],
                phone=MY_CAFE["phone"],
                email=MY_CAFE["email"],
                image_url=MY_CAFE["image_url"],
                receipt_footer_en="MyCafe demo branch. Track expenses and branch profit here.",
            )
        )

    category_map = {}
    for index, (name_en, name_ne) in enumerate(CAFE["categories"], start=1):
        category = (await db.execute(select(Category).where(Category.cafe_id == cafe.id, Category.name_en == name_en))).scalar_one_or_none()
        if not category:
            category = Category(name_en=name_en, name_ne=name_ne, sort_order=index, is_active=True, cafe_id=cafe.id)
            db.add(category)
            await db.flush()
        category_map[name_en] = category

    for category_name, name_en, name_ne, description, price, image_url in CAFE["items"][:5]:
        exists = (await db.execute(select(MenuItem).where(MenuItem.cafe_id == cafe.id, MenuItem.name_en == name_en))).scalar_one_or_none()
        if exists:
            continue
        db.add(
            MenuItem(
                cafe_id=cafe.id,
                category_id=category_map[category_name].id,
                name_en=name_en,
                name_ne=name_ne,
                description_en=description,
                description_ne=description,
                price=Decimal(str(price)),
                image_url=image_url,
                is_available=True,
                is_featured=random.choice([True, False]),
                preparation_time_mins=random.choice([8, 10, 12, 15]),
                created_by=platform_admin.id,
            )
        )

    for table_number in range(1, 5):
        name = f"B-{table_number:02d}"
        exists = (await db.execute(select(Table).where(Table.cafe_id == cafe.id, Table.name == name))).scalar_one_or_none()
        if not exists:
            db.add(
                Table(
                    cafe_id=cafe.id,
                    name=name,
                    capacity=random.choice([2, 4, 6]),
                    floor="Ground" if table_number <= 2 else "Upper",
                    status=random.choice([TableStatus.available, TableStatus.available, TableStatus.occupied]),
                    qr_token=secrets.token_hex(16),
                )
            )

    if not (await db.execute(select(Inventory).where(Inventory.cafe_id == cafe.id).limit(1))).scalar_one_or_none():
        for name, unit, stock, threshold, cost in [("Beans", "kg", 12, 4, 900), ("Milk", "L", 18, 6, 110), ("Cups", "pcs", 300, 80, 7)]:
            db.add(
                Inventory(
                    cafe_id=cafe.id,
                    name=name,
                    unit=unit,
                    current_stock=Decimal(str(stock)),
                    min_threshold=Decimal(str(threshold)),
                    cost_per_unit=Decimal(str(cost)),
                )
            )

    for name, email, phone in MY_CAFE["customers"]:
        user = await get_or_create_user(db, name=name, email=email, role=UserRole.customer, phone=phone, cafe_id=cafe.id)
        exists = (
            await db.execute(
                select(Customer).where(or_(Customer.user_id == user.id, Customer.phone == phone))
            )
        ).scalar_one_or_none()
        if not exists:
            db.add(Customer(cafe_id=cafe.id, user_id=user.id, name=name, phone=phone, email=email, total_visits=random.randint(1, 5), total_spent=Decimal("0.00")))

    return cafe


async def seed_activity(db) -> None:
    cafe = (await db.execute(select(Cafe).where(Cafe.slug == DEMO_CAFE_SLUG))).scalar_one_or_none()
    if not cafe:
        return
    users = []
    for name, email, phone in CUSTOMERS:
        user = await get_or_create_user(db, name=name, email=email, role=UserRole.customer, phone=phone, cafe_id=cafe.id)
        users.append((user, phone))
        exists = (
            await db.execute(
                select(Customer).where(or_(Customer.user_id == user.id, Customer.phone == phone))
            )
        ).scalar_one_or_none()
        if not exists:
            db.add(
                Customer(
                    cafe_id=cafe.id,
                    user_id=user.id,
                    name=name,
                    phone=phone,
                    email=email,
                    total_visits=random.randint(1, 9),
                    total_spent=Decimal("0.00"),
                )
            )
        else:
            exists.user_id = user.id
            exists.name = name
            exists.email = email
            exists.cafe_id = cafe.id

    await db.flush()
    order_count = await db.scalar(select(func.count(Order.id)))
    if order_count and order_count >= 12:
        return

    menu_items = (await db.execute(select(MenuItem).where(MenuItem.cafe_id == cafe.id))).scalars().all()
    tables = (await db.execute(select(Table).where(Table.cafe_id == cafe.id))).scalars().all()
    staff = (await db.execute(select(User).where(User.cafe_id == cafe.id, User.role.in_([UserRole.waiter, UserRole.staff])))).scalars().all()
    if not menu_items:
        return

    for index in range(24):
        customer_user, _ = random.choice(users)
        selected_items = random.sample(menu_items, k=random.randint(1, min(3, len(menu_items))))
        subtotal = Decimal("0.00")
        order = Order(
            cafe_id=cafe.id,
            table_id=random.choice(tables).id if tables and random.random() > 0.25 else None,
            waiter_id=random.choice(staff).id if staff and random.random() > 0.2 else None,
            customer_user_id=customer_user.id if random.random() > 0.25 else None,
            status=random.choice([OrderStatus.billed, OrderStatus.served, OrderStatus.ready, OrderStatus.preparing, OrderStatus.confirmed]),
            order_type=random.choice([OrderType.dine_in, OrderType.dine_in, OrderType.takeaway]),
            payment_method=random.choice([PaymentMethod.cash, PaymentMethod.card, PaymentMethod.esewa, PaymentMethod.khalti]),
            payment_status=random.choice([PaymentStatus.paid, PaymentStatus.paid, PaymentStatus.paid, PaymentStatus.unpaid]),
            notes=random.choice([None, "Less sugar", "Extra spicy", "No straw"]),
            created_at=datetime.now(UTC) - timedelta(days=random.randint(0, 20), hours=random.randint(0, 12)),
        )
        db.add(order)
        await db.flush()

        for item in selected_items:
            quantity = random.randint(1, 3)
            line_total = Decimal(item.price) * quantity
            subtotal += line_total
            db.add(
                OrderItem(
                    order_id=order.id,
                    menu_item_id=item.id,
                    quantity=quantity,
                    unit_price=item.price,
                    subtotal=line_total,
                    status=random.choice([OrderItemStatus.ready, OrderItemStatus.served, OrderItemStatus.preparing]),
                )
            )

        discount = Decimal(random.choice(["0.00", "0.00", "25.00", "50.00"]))
        vat = (subtotal * VAT_RATE).quantize(Decimal("0.01"))
        order.subtotal = subtotal
        order.vat_amount = vat
        order.discount_amount = discount
        order.grand_total = max(Decimal("0.00"), subtotal + vat - discount)
        if order.payment_status == PaymentStatus.paid:
            order.billed_at = order.created_at + timedelta(minutes=random.randint(18, 55))
            order.bill_number = f"BILL-{index + 1:04d}"
            earned = int(order.grand_total // Decimal("50"))
            order.loyalty_points_earned = earned
            if earned and order.customer_user_id:
                db.add(
                    LoyaltyLedger(
                        user_id=order.customer_user_id,
                        order_id=order.id,
                        type=LoyaltyLedgerType.earn,
                        points=earned,
                        amount_npr=order.grand_total,
                        description="Earned from paid order",
                    )
                )

    if not (await db.execute(select(Review).limit(1))).scalar_one_or_none():
        paid_orders = (
            await db.execute(select(Order).where(Order.customer_user_id.is_not(None)).limit(6))
        ).scalars().all()
        for order in paid_orders[:5]:
            db.add(
                Review(
                    customer_user_id=order.customer_user_id,
                    order_id=order.id,
                    rating=random.choice([4, 4, 5, 5, 5]),
                    comment=random.choice(REVIEW_COMMENTS),
                    status=ReviewStatus.published,
                    owner_reply=random.choice([None, "Thank you for visiting. We appreciate the feedback."]),
                    replied_at=datetime.now(UTC) - timedelta(days=random.randint(0, 5)),
                )
            )


async def seed_db():
    random.seed(42)
    print("Seeding demo database...")
    async with AsyncSessionLocal() as db:
        platform_admin = await get_or_create_user(
            db,
            name="Platform Admin",
            email="admin@swadlink.com",
            role=UserRole.platform_admin,
        )
        system_admin = await get_or_create_user(db, name="System Admin", email="system@swadlink.com", role=UserRole.admin)

        cafe = await seed_cafe(db, platform_admin)
        my_cafe = await seed_my_cafe(db, platform_admin)
        system_admin.cafe_id = cafe.id

        if not (await db.execute(select(Discount))).scalar_one_or_none():
            db.add(
                Discount(
                    code="WELCOME10",
                    type=DiscountType.percentage,
                    value=Decimal("10.00"),
                    min_order=Decimal("200.00"),
                    max_uses=100,
                    valid_from=datetime.now(UTC) - timedelta(days=1),
                    valid_to=datetime.now(UTC) + timedelta(days=90),
                    is_active=True,
                )
            )

        if not (await db.execute(select(StreakMilestone))).scalar_one_or_none():
            for day, pts in [(3, 10), (5, 20), (7, 50)]:
                db.add(StreakMilestone(day_number=day, points_reward=pts, reset_after=7, is_active=True))

        if not (await db.execute(select(LoyaltyRule))).scalar_one_or_none():
            db.add(
                LoyaltyRule(
                    name="Swad Link Rewards",
                    earn_rate=Decimal("0.0200"),
                    redeem_rate=Decimal("1.0000"),
                    minimum_points=50,
                    max_discount_amount=Decimal("500.00"),
                    max_discount_percent=Decimal("20.00"),
                    is_active=True,
                    created_by=platform_admin.id,
                )
            )

        await db.commit()

        await seed_activity(db)

        await db.commit()
        print("Demo database seeding complete.")
        print("Logins:")
        print(f"  platform admin: admin@swadlink.com / {PASSWORD}")
        print(f"  system admin:   system@swadlink.com / {PASSWORD}")
        print(f"  cafe owner:     {CAFE['owner'][1]} / {PASSWORD}")
        print(f"  waiter sample:  {CAFE['staff'][0][1]} / {PASSWORD}")
        print(f"  kitchen sample: {CAFE['staff'][1][1]} / {PASSWORD}")
        print(f"  waiter2 sample: {CAFE['staff'][2][1]} / {PASSWORD}")
        print(f"  customer:       {CUSTOMERS[0][1]} / {PASSWORD}")
        print(f"  cafe login URL: /cafe/{cafe.admin_login_token}")
        print(f"  my cafe login URL: /cafe/{my_cafe.admin_login_token}")


if __name__ == "__main__":
    asyncio.run(seed_db())



