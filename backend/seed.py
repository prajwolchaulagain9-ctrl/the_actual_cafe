import asyncio
import random
import secrets
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, or_, select

from app.core.cafe_scope import slugify
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.domain import (
    Cafe,
    CafeSettings,
    Category,
    Customer,
    Inventory,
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


CAFE_DEMOS = [
    {
        "name": "Himalayan Brew House",
        "description": "Specialty coffee, breakfast plates, and quiet work corners near Thamel.",
        "address": "Thamel, Kathmandu",
        "phone": "9801000001",
        "email": "hello@himalayanbrew.demo",
        "image_url": "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&q=80&w=1200",
        "owner": ("Aarav Shrestha", "owner.himalayan@swad-sync.com"),
        "staff": [("Maya Gurung", "staff.himalayan@swad-sync.com"), ("Nischal Rai", "barista.himalayan@swad-sync.com")],
        "categories": [
            ("Signature Coffee", "सिग्नेचर कफी"),
            ("Breakfast", "ब्रेकफास्ट"),
            ("Bakery", "बेकरी"),
            ("Cold Bar", "चिसो पेय"),
        ],
        "items": [
            ("Signature Coffee", "Everest Cappuccino", "सगरमाथा क्यापुचिनो", "Double shot espresso with velvety milk foam.", 280, "https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=800"),
            ("Signature Coffee", "Thamel Flat White", "ठमेल फ्ल्याट ह्वाइट", "Smooth ristretto-forward flat white.", 300, "https://images.unsplash.com/photo-1497636577773-f1231844b336?auto=format&fit=crop&q=80&w=800"),
            ("Breakfast", "Masala Omelette Toast", "मसला ओमलेट टोस्ट", "Eggs, herbs, chili, and toasted sourdough.", 360, "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&q=80&w=800"),
            ("Breakfast", "Buckwheat Pancake Stack", "फापर प्यानकेक", "Honey, seasonal fruit, and whipped yogurt.", 420, "https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&q=80&w=800"),
            ("Bakery", "Cinnamon Swirl", "दालचिनी स्वर्ल", "Warm cinnamon pastry with coffee glaze.", 190, "https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&q=80&w=800"),
            ("Cold Bar", "Iced Caramel Macchiato", "आइस क्यारामेल माकियाटो", "Milk, vanilla, espresso, and caramel.", 340, "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=800"),
        ],
    },
    {
        "name": "Patan Courtyard Cafe",
        "description": "Newari-inspired snacks, tea, and all-day cafe food by the old courtyard.",
        "address": "Mangal Bazaar, Lalitpur",
        "phone": "9801000002",
        "email": "hello@patancourtyard.demo",
        "image_url": "https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&q=80&w=1200",
        "owner": ("Sanjana Maharjan", "owner.patan@swad-sync.com"),
        "staff": [("Rabin Tamang", "staff.patan@swad-sync.com"), ("Kriti Shakya", "cashier.patan@swad-sync.com")],
        "categories": [
            ("Newari Bites", "नेवारी खाजा"),
            ("Tea & Infusions", "चिया"),
            ("Lunch Bowls", "लन्च बाउल"),
            ("Desserts", "मिठाई"),
        ],
        "items": [
            ("Newari Bites", "Buff Choila Toast", "बफ छोइला टोस्ट", "Spiced choila on crisp house toast.", 390, "https://images.unsplash.com/photo-1546039907-7fa05f864c02?auto=format&fit=crop&q=80&w=800"),
            ("Newari Bites", "Chatamari Roll", "चटामरी रोल", "Rice crepe roll with egg and minced chicken.", 330, "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&q=80&w=800"),
            ("Tea & Infusions", "Himalayan Masala Tea", "हिमाली मसला चिया", "Spiced milk tea brewed strong.", 160, "https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?auto=format&fit=crop&q=80&w=800"),
            ("Tea & Infusions", "Lemon Ginger Honey", "कागती अदुवा मह", "Hot lemon, ginger, and local honey.", 180, "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=800"),
            ("Lunch Bowls", "Kwati Rice Bowl", "क्वाँटी राइस बाउल", "Mixed bean stew with rice and pickles.", 430, "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&q=80&w=800"),
            ("Desserts", "Juju Dhau Cheesecake", "जुजु धौ चीजकेक", "Creamy yogurt cheesecake with berry compote.", 290, "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&q=80&w=800"),
        ],
    },
    {
        "name": "Pokhara Lakeside Roastery",
        "description": "Lakeside coffee bar with roasted beans, sandwiches, and sunset coolers.",
        "address": "Lakeside Road, Pokhara",
        "phone": "9801000003",
        "email": "hello@lakesideroastery.demo",
        "image_url": "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=1200",
        "owner": ("Kiran Gurung", "owner.pokhara@swad-sync.com"),
        "staff": [("Pema Lama", "staff.pokhara@swad-sync.com"), ("Asha KC", "barista.pokhara@swad-sync.com")],
        "categories": [
            ("Roastery", "रोस्टरी"),
            ("Sandwiches", "स्यान्डविच"),
            ("Coolers", "कुलर"),
            ("Sweet Plates", "मिठो प्लेट"),
        ],
        "items": [
            ("Roastery", "Lakeside Pour Over", "लेकसाइड पोर ओभर", "Single-origin pour over with bright citrus notes.", 360, "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&q=80&w=800"),
            ("Roastery", "Honey Latte", "हनी लाटे", "Espresso, steamed milk, and local honey.", 310, "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&q=80&w=800"),
            ("Sandwiches", "Grilled Chicken Panini", "ग्रिल्ड चिकेन पानिनी", "Chicken, cheese, and herb aioli.", 460, "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&q=80&w=800"),
            ("Sandwiches", "Mushroom Melt", "मसरूम मेल्ट", "Sauteed mushrooms, cheddar, and sourdough.", 420, "https://images.unsplash.com/photo-1528736235302-52922df5c122?auto=format&fit=crop&q=80&w=800"),
            ("Coolers", "Mint Lemon Cooler", "पुदिना लेमन कुलर", "Fresh lemon, mint, and soda.", 220, "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800"),
            ("Sweet Plates", "Apple Crumble", "स्याउ क्रम्बल", "Warm crumble with vanilla cream.", 300, "https://images.unsplash.com/photo-1535920527002-b35e96722eb9?auto=format&fit=crop&q=80&w=800"),
        ],
    },
]

CUSTOMERS = [
    ("Riya Karki", "customer.riya@swad-sync.com", "9810000001"),
    ("Prabin Adhikari", "customer.prabin@swad-sync.com", "9810000002"),
    ("Nima Sherpa", "customer.nima@swad-sync.com", "9810000003"),
    ("Anu Thapa", "customer.anu@swad-sync.com", "9810000004"),
    ("Sujal Basnet", "customer.sujal@swad-sync.com", "9810000005"),
    ("Mina Rai", "customer.mina@swad-sync.com", "9810000006"),
]

REVIEW_COMMENTS = [
    "Great service and the coffee tasted fresh.",
    "The QR ordering flow was fast and easy.",
    "Loved the ambience. Food arrived hot.",
    "Good menu variety and friendly staff.",
    "The rewards points make me want to come back.",
]


async def get_or_create_user(db, *, name: str, email: str, role: UserRole, cafe_id=None, phone: str | None = None) -> User:
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user:
        if cafe_id and user.cafe_id != cafe_id:
            user.cafe_id = cafe_id
        user.role = role
        user.is_active = True
        return user
    user = User(
        name=name,
        email=email,
        password_hash=hash_password(PASSWORD),
        role=role,
        cafe_id=cafe_id,
        phone=phone,
        is_active=True,
        last_login_at=datetime.now(UTC) - timedelta(days=random.randint(1, 10)),
    )
    db.add(user)
    await db.flush()
    return user


async def seed_cafe(db, demo: dict, platform_admin: User) -> Cafe:
    owner_name, owner_email = demo["owner"]
    owner = await get_or_create_user(db, name=owner_name, email=owner_email, role=UserRole.cafe_owner)
    slug = slugify(demo["name"])
    cafe = (await db.execute(select(Cafe).where(Cafe.slug == slug))).scalar_one_or_none()
    if not cafe:
        cafe = Cafe(
            name=demo["name"],
            slug=slug,
            description=demo["description"],
            address=demo["address"],
            phone=demo["phone"],
            email=demo["email"],
            image_url=demo["image_url"],
            owner_id=owner.id,
            is_active=True,
        )
        db.add(cafe)
        await db.flush()
    else:
        cafe.description = demo["description"]
        cafe.address = demo["address"]
        cafe.phone = demo["phone"]
        cafe.email = demo["email"]
        cafe.image_url = demo["image_url"]
        cafe.owner_id = owner.id
        cafe.is_active = True

    owner.cafe_id = cafe.id
    for index, (staff_name, staff_email) in enumerate(demo["staff"]):
        role = UserRole.waiter if index == 0 else UserRole.kitchen_staff
        await get_or_create_user(db, name=staff_name, email=staff_email, role=role, cafe_id=cafe.id)

    if not (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == cafe.id))).scalar_one_or_none():
        db.add(
            CafeSettings(
                cafe_id=cafe.id,
                cafe_name=cafe.name,
                address=cafe.address,
                phone=cafe.phone[:10] if cafe.phone else None,
                email=cafe.email,
                receipt_footer_en="Thank you for visiting. Scan your receipt QR to earn rewards.",
            )
        )

    category_map = {}
    for index, (name_en, name_ne) in enumerate(demo["categories"], start=1):
        category = (
            await db.execute(select(Category).where(Category.cafe_id == cafe.id, Category.name_en == name_en))
        ).scalar_one_or_none()
        if not category:
            category = Category(cafe_id=cafe.id, name_en=name_en, name_ne=name_ne, sort_order=index, is_active=True)
            db.add(category)
            await db.flush()
        category_map[name_en] = category

    for category_name, name_en, name_ne, description, price, image_url in demo["items"]:
        exists = (
            await db.execute(select(MenuItem).where(MenuItem.cafe_id == cafe.id, MenuItem.name_en == name_en))
        ).scalar_one_or_none()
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


async def seed_activity(db, cafe: Cafe) -> None:
    users = []
    for name, email, phone in CUSTOMERS:
        user = await get_or_create_user(db, name=name, email=email, role=UserRole.customer, phone=phone)
        users.append((user, phone))
        exists = (
            await db.execute(
                select(Customer).where(
                    Customer.cafe_id == cafe.id,
                    or_(Customer.user_id == user.id, Customer.phone == phone),
                )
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

    await db.flush()
    order_count = await db.scalar(select(func.count(Order.id)).where(Order.cafe_id == cafe.id))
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
            order.bill_number = f"BILL-{str(cafe.id)[:4].upper()}-{index + 1:04d}"
            earned = int(order.grand_total // Decimal("50"))
            order.loyalty_points_earned = earned
            if earned:
                db.add(
                    LoyaltyLedger(
                        user_id=customer_user.id,
                        cafe_id=cafe.id,
                        order_id=order.id,
                        type=LoyaltyLedgerType.earn,
                        points=earned,
                        amount_npr=order.grand_total,
                        description=f"Earned from {cafe.name} order",
                    )
                )

    if not (await db.execute(select(Review).where(Review.cafe_id == cafe.id))).scalar_one_or_none():
        paid_orders = (
            await db.execute(
                select(Order).where(Order.cafe_id == cafe.id, Order.customer_user_id.is_not(None)).limit(6)
            )
        ).scalars().all()
        for order in paid_orders[:5]:
            db.add(
                Review(
                    cafe_id=cafe.id,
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
            email="admin@swad-sync.com",
            role=UserRole.platform_admin,
        )
        await get_or_create_user(db, name="System Admin", email="system@swad-sync.com", role=UserRole.admin)

        cafes = []
        for demo in CAFE_DEMOS:
            cafes.append(await seed_cafe(db, demo, platform_admin))

        if not (await db.execute(select(LoyaltyRule))).scalar_one_or_none():
            db.add(
                LoyaltyRule(
                    name="Swad-Sync Rewards",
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

        for cafe in cafes:
            await seed_activity(db, cafe)

        await db.commit()
        print("Demo database seeding complete.")
        print("Logins:")
        print(f"  platform admin: admin@swad-sync.com / {PASSWORD}")
        print(f"  system admin:   system@swad-sync.com / {PASSWORD}")
        for demo in CAFE_DEMOS:
            print(f"  cafe owner:     {demo['owner'][1]} / {PASSWORD}")
        print(f"  staff sample:   {CAFE_DEMOS[0]['staff'][0][1]} / {PASSWORD}")
        print(f"  customer:       {CUSTOMERS[0][1]} / {PASSWORD}")


if __name__ == "__main__":
    asyncio.run(seed_db())
