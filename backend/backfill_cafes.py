import asyncio
import re
import secrets

from sqlalchemy import select, update

from app.core.database import AsyncSessionLocal
from app.models.domain import Cafe, CafeSettings, User, UserRole
from app.utils.plans import trial_expires_at


def generate_slug(name: str) -> str:
    slug = name.strip().lower()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"\s+", "-", slug)
    slug = re.sub(r"-+", "-", slug)
    return slug.strip("-")[:50] or "cafe"


async def main() -> None:
    async with AsyncSessionLocal() as db:
        existing = (await db.execute(select(Cafe).order_by(Cafe.created_at).limit(1))).scalar_one_or_none()
        if existing:
            print("Cafe already exists. Skipping backfill.")
            print(f"Cafe login URL: /cafe/{existing.admin_login_token}")
            return

        settings = (await db.execute(select(CafeSettings).order_by(CafeSettings.id).limit(1))).scalar_one_or_none()
        cafe_name = settings.cafe_name if settings and settings.cafe_name else "Default Cafe"
        slug = generate_slug(cafe_name)
        token = f"{slug}-{secrets.token_hex(4)}"

        cafe = Cafe(name=cafe_name, slug=slug, admin_login_token=token, is_active=True, plan_tier="trial", plan_expires_at=trial_expires_at())
        db.add(cafe)
        await db.flush()

        await db.execute(
            update(User)
            .where(
                User.role.notin_([UserRole.customer, UserRole.platform_admin]),
                User.cafe_id.is_(None),
            )
            .values(cafe_id=cafe.id)
        )
        await db.commit()

        print("Backfill complete.")
        print(f"Cafe: {cafe.name}")
        print(f"Cafe login URL: /cafe/{cafe.admin_login_token}")


if __name__ == "__main__":
    asyncio.run(main())
