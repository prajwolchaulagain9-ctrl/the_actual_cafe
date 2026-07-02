import asyncio
from decimal import Decimal

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.domain import Cafe, Category, MenuItem, User, UserRole

CAFE_LOGIN_TOKEN = "my-cafe-08636989"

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
        ("Green Tea", "ग्रीन टी", "Premium Japanese green tea", 150, False),
        ("Masala Chai", "मसला चिया", "Spiced Indian tea with milk", 120, True),
        ("Cold Coffee", "आइस कफी", "Chilled coffee with milk and ice", 300, True),
        ("Fresh Lemonade", "ताजा लेमोनेड", "Freshly squeezed lemon drink", 180, False),
        ("Mango Smoothie", "आँप स्मूदी", "Fresh mango blended with yogurt", 350, True),
        ("Hot Chocolate", "हट चकलेट", "Rich creamy hot chocolate", 250, False),
        ("Iced Tea", "आइस टी", "Refreshing iced tea with lemon", 180, False),
    ],
    "Breakfast": [
        ("Chicken Momo", "चिकेन म:म:", "Steamed chicken dumplings with dipping sauce", 280, True),
        ("Veg Spring Roll", "भेज स्प्रिङ रोल", "Crispy vegetable spring rolls", 220, False),
        ("French Fries", "फ्रेन्च फ्राइज", "Crispy golden french fries", 180, True),
        ("Sandwich", "स्यान्डविच", "Grilled veggie sandwich", 250, False),
        ("Pancake", "प्यानकिक", "Fluffy pancakes with maple syrup", 350, True),
    ],
    "Main Course": [
        ("Chicken Chowmein", "चिकेन चाउमिन", "Stir-fried noodles with chicken and vegetables", 320, True),
        ("Veg Fried Rice", "भेज फ्राइड राइस", "Wok-fried rice with mixed vegetables", 280, False),
        ("Jhol Momo", "झोल म:म:", "Nepali-style soup momo", 350, True),
       ("Burger", "बर्गर", "Grilled chicken burger with fries", 400, True),
        ("Steam Rice & Curry", "भात र तरकारी", "Steamed rice with seasonal vegetables curry", 250, False),
        ("Chicken Sekuwa", "चिकेन सेकुवा", "Grilled spiced chicken pieces", 450, True),
        ("Dal Bhat", "दाल भात", "Traditional Nepali lentil soup with rice", 300, True),
        ("Pizza", "पिज्जा", "Baked cheese pizza with toppings", 500, True),
    ],
    "Desserts": [
        ("Tiramisu", "टिरामिसु", "Classic Italian coffee dessert", 380, True),
        ("Chocolate Cake", "चकलेट केक", "Rich chocolate layered cake", 350, True),
        ("Ice Cream", "आइसक्रिम", "Vanilla chocolate strawberry", 150, True),
        ("Carrot Halwa", "गाजरको हलुवा", "Traditional Nepali carrot pudding", 200, False),
        ("Fruit Custard", "फ्रुट कस्टर्ड", "Mixed fruit custard dessert", 250, False),
    ],
}


async def seed():
    async with AsyncSessionLocal() as db:
        cafe = await db.scalar(
            select(Cafe).where(Cafe.admin_login_token == CAFE_LOGIN_TOKEN)
        )
        if not cafe:
            print(f"Cafe with token '{CAFE_LOGIN_TOKEN}' not found.")
            return

        owner = await db.scalar(
            select(User).where(
                User.cafe_id == cafe.id, User.role == UserRole.cafe_owner
            )
        )
        if not owner:
            print(f"No owner found for cafe '{cafe.name}'.")
            return

        created = 0
        for cat_en, cat_ne in CATEGORIES:
            category = await db.scalar(
                select(Category).where(
                    Category.cafe_id == cafe.id, Category.name_en == cat_en
                )
            )
            if not category:
                category = Category(
                    cafe_id=cafe.id,
                    name_en=cat_en,
                    name_ne=cat_ne,
                    sort_order=CATEGORIES.index((cat_en, cat_ne)) + 1,
                )
                db.add(category)
                await db.flush()

            for name_en, name_ne, desc, price, featured in ITEMS.get(cat_en, []):
                exists = await db.scalar(
                    select(MenuItem).where(
                        MenuItem.cafe_id == cafe.id,
                        MenuItem.name_en == name_en,
                    )
                )
                if exists:
                    continue
                db.add(
                    MenuItem(
                        cafe_id=cafe.id,
                        category_id=category.id,
                        name_en=name_en,
                        name_ne=name_ne,
                        description_en=desc,
                        description_ne=desc,
                        price=Decimal(str(price)),
                        is_available=True,
                        is_featured=featured,
                        preparation_time_mins=10,
                        created_by=owner.id,
                    )
                )
                created += 1

        await db.commit()
        print(f"Seeded {created} menu items for cafe '{cafe.name}'.")


if __name__ == "__main__":
    asyncio.run(seed())
