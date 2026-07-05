import secrets

from fastapi import APIRouter, Depends, HTTPException, Request
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis import get_redis, sanitize_redis_value
from app.models.domain import AuditStatus, Table
from app.schemas.qr import QrResolveResponse
from app.schemas.tables import PublicTableResponse
from app.utils.audit import emit_structured_event, write_audit_log

router = APIRouter(prefix="/qr", tags=["qr"])


@router.get("/{qr_token}", response_model=QrResolveResponse)
async def resolve_qr(
    qr_token: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> QrResolveResponse:
    client_host = request.client.host if request.client else "unknown"
    spam_key = f"qr-resolve:{sanitize_redis_value(client_host)}:{sanitize_redis_value(qr_token)}"
    count = await redis.incr(spam_key)
    if count == 1:
        await redis.expire(spam_key, 60)
    if count > 60:
        emit_structured_event("qr.resolve_rate_limited", level="warning", qr_token=qr_token, client_host=client_host, request_count=count)
        await write_audit_log(
            db,
            request=request,
            action="qr.resolve_rate_limited",
            status=AuditStatus.failure,
            resource_type="qr_token",
            resource_id=qr_token,
            new_value={"client_host": client_host, "request_count": count},
        )
        await db.commit()
        raise HTTPException(status_code=429, detail={"code": "RATE_LIMITED", "message": "Too many QR requests. Please wait a minute."})

    table = (
        await db.execute(select(Table).where(Table.qr_token == qr_token))
    ).scalar_one_or_none()
    if not table:
        emit_structured_event("qr.resolve_invalid", level="warning", qr_token=qr_token, client_host=client_host)
        await write_audit_log(
            db,
            request=request,
            action="qr.resolve_invalid",
            status=AuditStatus.failure,
            resource_type="qr_token",
            resource_id=qr_token,
            new_value={"client_host": client_host},
        )
        await db.commit()
        raise HTTPException(status_code=404, detail={"code": "INVALID_QR", "message": "Invalid QR code"})

    emit_structured_event("qr.resolve_success", qr_token=qr_token, table_id=str(table.id), cafe_id=str(table.cafe_id), client_host=client_host)
    await write_audit_log(
        db,
        request=request,
        action="qr.resolve_success",
        status=AuditStatus.success,
        resource_type="table",
        resource_id=str(table.id),
        new_value={"qr_token": qr_token, "cafe_id": str(table.cafe_id)},
    )
    await db.commit()
    return QrResolveResponse(
        table=PublicTableResponse.model_validate(table),
        qr_token=qr_token,
        customer_url=f"/customer/tables/{table.id}/menu?qr={qr_token}",
    )


def fresh_qr_token() -> str:
    return secrets.token_hex(16)
