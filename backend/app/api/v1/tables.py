import secrets
import uuid

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from pydantic import BaseModel
from redis.asyncio import Redis
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.redis import get_redis, sanitize_redis_value
from app.core.security import require_cafe_owner, require_staff
from app.models.domain import AuditStatus, Cafe, CafeSettings, Table, User
from app.schemas.qr import QrRegenerateResponse
from app.schemas.tables import PublicTableResponse, TableCreate, TableResponse, TableStatusUpdate, TableUpdate
from app.socket.server import sio
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/tables", tags=["tables"])


@router.get("", response_model=list[TableResponse])
async def list_tables(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[Table]:
    return (
        await db.execute(
            select(Table)
            .where(Table.cafe_id == user.cafe_id)
            .order_by(Table.floor, Table.name)
        )
    ).scalars().all()


@router.post("", response_model=TableResponse)
async def create_table(
    request: Request,
    payload: TableCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> Table:
    # Enforce per-branch table limit set by the super admin
    cafe = await db.get(Cafe, admin.cafe_id)
    if cafe and cafe.max_tables is not None:
        current_count = await db.scalar(
            select(func.count(Table.id)).where(Table.cafe_id == admin.cafe_id)
        ) or 0
        if current_count >= cafe.max_tables:
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "TABLE_LIMIT_REACHED",
                    "message": f"This branch is limited to {cafe.max_tables} table{'s' if cafe.max_tables != 1 else ''}. Contact support to increase your limit.",
                },
            )
    table = Table(**payload.model_dump(), qr_token=secrets.token_hex(16), cafe_id=admin.cafe_id)
    db.add(table)
    await write_audit_log(db, request=request, action="table.created", status=AuditStatus.success, actor=admin, resource_type="table", resource_id=str(table.id))
    await db.commit()
    await db.refresh(table)
    return table


@router.put("/{table_id}", response_model=TableResponse)
async def update_table(
    table_id: uuid.UUID,
    request: Request,
    payload: TableUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> Table:
    table = await db.get(Table, table_id)
    if not table or table.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    old_value = TableResponse.model_validate(table).model_dump(mode="json")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(table, key, value)
    await write_audit_log(db, request=request, action="table.updated", status=AuditStatus.success, actor=admin, resource_type="table", resource_id=str(table.id), old_value=old_value, new_value=payload.model_dump(exclude_unset=True))
    await db.commit()
    await db.refresh(table)
    return table


@router.patch("/{table_id}/status", response_model=TableResponse)
async def update_table_status(
    table_id: uuid.UUID,
    request: Request,
    payload: TableStatusUpdate,
    db: AsyncSession = Depends(get_db),
    staff: User = Depends(require_staff),
) -> Table:
    table = await db.get(Table, table_id)
    if not table or table.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    old_value = {"status": table.status.value}
    table.status = payload.status
    await write_audit_log(db, request=request, action="table.status_updated", status=AuditStatus.success, actor=staff, resource_type="table", resource_id=str(table.id), old_value=old_value, new_value=payload.model_dump(mode="json"))
    await db.commit()
    await db.refresh(table)
    return table


@router.get("/by-token/{qr_token}", response_model=PublicTableResponse)
async def get_table_by_token(qr_token: str, db: AsyncSession = Depends(get_db)) -> Table:
    table = (await db.execute(select(Table).where(Table.qr_token == qr_token))).scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail={"code": "INVALID_QR", "message": "Invalid QR code"})
    return table


@router.get("/by-qr/{qr_token}/cafe-info")
async def get_cafe_info_by_qr(qr_token: str, db: AsyncSession = Depends(get_db)) -> dict:
    """Return cafe branding info for a QR token — used by customer login page."""
    table = (await db.execute(select(Table).where(Table.qr_token == qr_token))).scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail={"code": "INVALID_QR", "message": "Invalid QR code"})
    settings_row = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == table.cafe_id))).scalar_one_or_none()
    cafe = await db.get(Cafe, table.cafe_id)
    cafe_name = settings_row.cafe_name if settings_row else (cafe.name if cafe else "")
    logo_url = settings_row.logo_url if settings_row else None
    return {"cafe_id": str(table.cafe_id), "cafe_name": cafe_name, "logo_url": logo_url}


class AssignStaffPayload(BaseModel):
    staff_id: uuid.UUID | None = None


@router.patch("/{table_id}/assign-staff", response_model=TableResponse)
async def assign_staff_to_table(
    table_id: uuid.UUID,
    request: Request,
    payload: AssignStaffPayload,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> Table:
    table = await db.get(Table, table_id)
    if not table or table.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})
    if payload.staff_id is not None:
        staff = await db.get(User, payload.staff_id)
        if not staff or staff.cafe_id != admin.cafe_id:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Staff member not found."})
    table.assigned_staff_id = payload.staff_id
    await write_audit_log(db, request=request, action="table.staff_assigned", status=AuditStatus.success, actor=admin, resource_type="table", resource_id=str(table.id), new_value={"staff_id": str(payload.staff_id) if payload.staff_id else None})
    await db.commit()
    await db.refresh(table)
    # Eagerly load assigned_staff name
    if table.assigned_staff_id and table.assigned_staff:
        table.__dict__["assigned_staff_name"] = table.assigned_staff.name
    return table


class CallWaiterPayload(BaseModel):
    qr_token: str
    guest_session_id: str | None = None


@router.post("/call-waiter")
@limiter.limit("3/minute")
async def call_waiter_by_table(
    request: Request,
    payload: CallWaiterPayload,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> dict:
    """Customer bell — notifies the assigned waiter for a table via Socket.io."""
    table = (await db.execute(select(Table).where(Table.qr_token == payload.qr_token))).scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail={"code": "INVALID_QR", "message": "Invalid QR code"})

    rate_key = f"bell:{sanitize_redis_value(payload.qr_token)}"
    count = await redis.incr(rate_key)
    if count == 1:
        await redis.expire(rate_key, 60)
    if count > 3:
        raise HTTPException(status_code=429, detail={"code": "RATE_LIMITED", "message": "Waiter already notified. Please wait before calling again."})

    event_data = {
        "table_name": table.name,
        "table_id": str(table.id),
        "message": f"Table {table.name} is calling for assistance.",
    }

    if table.assigned_staff_id:
        await sio.emit("waiter:call", event_data, room=f"staff:{table.assigned_staff_id}")
    else:
        await sio.emit("waiter:call", event_data, room="staff")

    return {"ok": True, "message": "Waiter has been notified."}


@router.post("/{table_id}/regenerate-qr", response_model=QrRegenerateResponse)
async def regenerate_table_qr(
    table_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> QrRegenerateResponse:
    table = await db.get(Table, table_id)
    if not table or table.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    table.qr_token = secrets.token_hex(16)
    await write_audit_log(
        db,
        request=request,
        action="table.qr_regenerated",
        status=AuditStatus.success,
        actor=admin,
        resource_type="table",
        resource_id=str(table.id),
    )
    await db.commit()
    await db.refresh(table)
    return QrRegenerateResponse(
        table_id=table.id,
        qr_token=table.qr_token,
        customer_url=f"/customer/tables/{table.id}/menu?qr={table.qr_token}",
    )
