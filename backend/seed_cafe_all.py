import asyncio
import random
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.domain import (
    Cafe, Category, MenuItem, User, UserRole, Table, TableStatus,
    Inventory, Customer, Order, OrderItem, OrderItemStatus, OrderStatus,
    OrderType, PaymentMethod, PaymentStatus, Review, ReviewStatus,
    CafeSettings, LoyaltyLedger, LoyaltyLedgerType, Expense, ExpenseCategory
)
from app.core.security import hash_password

CAFE_LOGIN_TOKEN = "my-cafe-08636989"
VAT_RATE = Decimal("0.13")

CATEGORIES = [
    ("Beverages", "पेय पदार्थ"),
    ("Breakfast", "नास्ता"),
    ("Main Course", "मुख्य खाना"),
    ("Desserts", "मिठाई"),
]

ITEMS = {
    "Beverages": [
        ("Espresso", "एस्प्रेसो", "Rich double shot espresso", 180, False),
        ("Cappuccino", "क्यापुचिनो", "Espresso with steamed milk and foam", 250, True),
        ("Latte", "ल्याटे", "Smooth espresso with steamed milk", 280, True),
        ("Americano", "अमेरिकानो", "Espresso diluted with hot water", 200, False),
        ("Mocha", "मोका", "Espresso with chocolate and steamed milk", 320, False),
    ],
    "Breakfast": [
        ("Chicken Momo", "चिकेन म:म:", "Steamed chicken dumplings with dipping sauce", 280, True),
        ("Veg Spring Roll", "भेज स्प्रिङ रोल", "Crispy vegetable spring rolls", 220, False),
        ("French Fries", "फ्रेन्च फ्राइज", "Crispy golden french fries", 180, True),
    ],
    "Main Course": [
        ("Chicken Chowmein", "चिकेन चाउमिन", "Stir-fried noodles with chicken and vegetables", 320, True),
        ("Veg Fried Rice", "भेज फ्राइड राइस", "Wok-fried rice with mixed vegetables", 280, False),
        ("Jhol Momo", "झोल म:म:", "Nepali-style soup momo", 350, True),
        ("Pizza", "पिज्जा", "Baked cheese pizza with toppings", 500, True),
    ],
    "Desserts": [
        ("Tiramisu", "टिरामिसु", "Classic Italian coffee dessert", 380, True),
        ("Chocolate Cake", "चकलेट केक", "Rich chocolate layered cake", 350, True),
        ("Ice Cream", "आइसक्रिम", "Vanilla chocolate strawberry", 150, True),
    ],
}

EXPENSE_CATEGORIES = [ExpenseCategory.ingredients, ExpenseCategory.rent, ExpenseCategory.utilities, ExpenseCategory.salaries, ExpenseCategory.marketing, ExpenseCategory.miscellaneous]

async def seed():
    print(f"Seeding all data for cafe token {CAFE_LOGIN_TOKEN}...")
    async with AsyncSessionLocal() as db:
        cafe = await db.scalar(select(Cafe).where(Cafe.admin_login_token == CAFE_LOGIN_TOKEN))
        if not cafe:
            print(f"Cafe with token '{CAFE_LOGIN_TOKEN}' not found.")
            return

        owner = await db.scalar(select(User).where(User.cafe_id == cafe.id, User.role == UserRole.cafe_owner))
        if not owner:
            print(f"No owner found for cafe '{cafe.name}'.")
            return

        # 1. Staff
        staff = list(await db.scalars(select(User).where(User.cafe_id == cafe.id, User.role.in_([UserRole.waiter, UserRole.kitchen_staff]))))
        if len(staff) < 2:
            w = User(cafe_id=cafe.id, name="Bikash Tamang", email=f"waiter_{cafe.id.hex[:6]}@demo.com", password_hash=hash_password("demo1234"), role=UserRole.waiter, is_active=True)
            k = User(cafe_id=cafe.id, name="Suresh Karki", email=f"kitchen_{cafe.id.hex[:6]}@demo.com", password_hash=hash_password("demo1234"), role=UserRole.kitchen_staff, is_active=True)
            db.add_all([w, k])
            await db.flush()
            staff.extend([w, k])

        # 2. Customers
        customers = list(await db.scalars(select(Customer).where(Customer.cafe_id == cafe.id)))
        if not customers:
            for i in range(5):
                phone = f"9810{random.randint(100000, 999999)}"
                c_user = User(name=f"Customer {i+1}", email=f"c{i+1}_{cafe.id.hex[:6]}@demo.com", password_hash=hash_password("demo1234"), role=UserRole.customer, phone=phone, is_active=True)
                db.add(c_user)
                await db.flush()
                cust = Customer(cafe_id=cafe.id, user_id=c_user.id, name=f"Customer {i+1}", phone=phone, email=c_user.email, total_visits=random.randint(1, 10), total_spent=Decimal("0.00"))
                db.add(cust)
                customers.append(cust)
            await db.flush()

        # 3. Settings
        settings = await db.scalar(select(CafeSettings).where(CafeSettings.cafe_id == cafe.id))
        if not settings:
            settings = CafeSettings(cafe_id=cafe.id, cafe_name=cafe.name, description="A cozy neighborhood cafe.", address="Kathmandu", phone="9800000000")
            db.add(settings)
        else:
            settings.brand_color = "#92400E"
            settings.brand_font = "jakarta"
            settings.receipt_footer_en = "Thank you for visiting!"

        # 4. Tables
        tables = list(await db.scalars(select(Table).where(Table.cafe_id == cafe.id)))
        if not tables:
            for i in range(1, 9):
                t = Table(cafe_id=cafe.id, name=f"T-{i:02d}", capacity=random.choice([2,4,6]), floor="Ground", status=TableStatus.available, qr_token=secrets.token_hex(16))
                db.add(t)
                tables.append(t)
            await db.flush()

        # 5. Inventory
        if not await db.scalar(select(Inventory).where(Inventory.cafe_id == cafe.id).limit(1)):
            for name, unit, stock, threshold, cost in [("Coffee Beans", "kg", 10, 5, 1200), ("Milk", "L", 20, 10, 110), ("Chicken", "kg", 15, 5, 500)]:
                db.add(Inventory(cafe_id=cafe.id, name=name, unit=unit, current_stock=Decimal(str(stock)), min_threshold=Decimal(str(threshold)), cost_per_unit=Decimal(str(cost))))

        # 6. Expenses
        if not await db.scalar(select(Expense).where(Expense.cafe_id == cafe.id).limit(1)):
            for _ in range(15):
                db.add(Expense(cafe_id=cafe.id, amount=Decimal(str(random.randint(500, 5000))), category=random.choice(EXPENSE_CATEGORIES), description="Monthly supplies", expense_date=datetime.now(UTC) - timedelta(days=random.randint(0, 30)), created_by=owner.id))

        # 7. Menu Items
        menu_items = []
        for cat_en, cat_ne in CATEGORIES:
            category = await db.scalar(select(Category).where(Category.cafe_id == cafe.id, Category.name_en == cat_en))
            if not category:
                category = Category(cafe_id=cafe.id, name_en=cat_en, name_ne=cat_ne, sort_order=CATEGORIES.index((cat_en, cat_ne)) + 1)
                db.add(category)
                await db.flush()

            for name_en, name_ne, desc, price, featured in ITEMS.get(cat_en, []):
                item = await db.scalar(select(MenuItem).where(MenuItem.cafe_id == cafe.id, MenuItem.name_en == name_en))
                if not item:
                    item = MenuItem(cafe_id=cafe.id, category_id=category.id, name_en=name_en, name_ne=name_ne, description_en=desc, price=Decimal(str(price)), is_available=True, is_featured=featured, created_by=owner.id)
                    db.add(item)
                menu_items.append(item)
        await db.flush()

        # 8. Orders & Reviews & Loyalty
        if not await db.scalar(select(Order).where(Order.cafe_id == cafe.id).limit(1)):
            for index in range(25):
                customer = random.choice(customers)
                selected_items = random.sample(menu_items, k=random.randint(1, 3))
                
                subtotal = Decimal("0.00")
                for item in selected_items:
                    subtotal += Decimal(item.price) * random.randint(1, 3)
                    
                discount = Decimal(random.choice(["0.00", "0.00", "50.00"]))
                grand_total = max(Decimal("0.00"), subtotal - discount)
                vat = (grand_total - (grand_total / (Decimal("1") + VAT_RATE))).quantize(Decimal("0.01"))
                
                created = datetime.now(UTC) - timedelta(days=random.randint(0, 30), hours=random.randint(0, 12))
                order = Order(
                    cafe_id=cafe.id,
                    table_id=random.choice(tables).id,
                    waiter_id=random.choice(staff).id,
                    customer_user_id=customer.user_id,
                    status=OrderStatus.served,
                    order_type=OrderType.dine_in,
                    payment_method=PaymentMethod.cash,
                    payment_status=PaymentStatus.paid,
                    created_at=created,
                    billed_at=created + timedelta(minutes=45),
                    subtotal=subtotal,
                    discount_amount=discount,
                    vat_amount=vat,
                    grand_total=grand_total,
                    bill_number=f"BLL-{random.randint(1000, 9999)}"
                )
                db.add(order)
                await db.flush()

                for item in selected_items:
                    db.add(OrderItem(order_id=order.id, menu_item_id=item.id, quantity=random.randint(1, 3), unit_price=item.price, subtotal=Decimal(item.price), status=OrderItemStatus.served))

                # Loyalty
                db.add(LoyaltyLedger(user_id=customer.user_id, order_id=order.id, type=LoyaltyLedgerType.earn, points=int(grand_total // 50), amount_npr=grand_total, description="Order earned"))
                
                # Review
                if random.random() > 0.5:
                    db.add(Review(customer_user_id=customer.user_id, order_id=order.id, rating=random.choice([4, 5]), comment="Amazing food and vibe!", status=ReviewStatus.published, created_at=created + timedelta(days=1)))

        await db.commit()
        print("Successfully seeded all tables for cafe.")

if __name__ == "__main__":
    asyncio.run(seed())
