import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_cafe_owner, require_staff
from app.models.domain import AuditStatus, Table, User
from app.schemas.qr import QrRegenerateResponse
from app.schemas.tables import PublicTableResponse, TableCreate, TableResponse, TableStatusUpdate, TableUpdate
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
