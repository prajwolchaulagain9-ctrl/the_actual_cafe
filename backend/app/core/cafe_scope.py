import re
import uuid

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.domain import Cafe, User, UserRole


SLUG_RE = re.compile(r"[^a-z0-9]+")


def slugify(value: str) -> str:
    slug = SLUG_RE.sub("-", value.strip().lower()).strip("-")
    return slug or "cafe"


async def first_active_cafe(db: AsyncSession) -> Cafe | None:
    return (await db.execute(select(Cafe).where(Cafe.is_active.is_(True)).order_by(Cafe.created_at))).scalars().first()


async def get_default_cafe_id(db: AsyncSession) -> uuid.UUID:
    cafe = await first_active_cafe(db)
    if not cafe:
        raise HTTPException(status_code=404, detail={"code": "NO_CAFE", "message": "No active cafe is available."})
    return cafe.id


async def resolve_cafe_for_user(db: AsyncSession, user: User, requested_cafe_id: uuid.UUID | None = None) -> uuid.UUID:
    if user.role in {UserRole.admin, UserRole.platform_admin}:
        return requested_cafe_id or await get_default_cafe_id(db)
    if user.role in {UserRole.cafe_owner, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff} and user.cafe_id:
        if requested_cafe_id and requested_cafe_id != user.cafe_id:
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
        return user.cafe_id
    raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})


async def ensure_cafe_exists(db: AsyncSession, cafe_id: uuid.UUID) -> Cafe:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe or not cafe.is_active:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe not found."})
    return cafe
