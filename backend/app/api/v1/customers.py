import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cafe_scope import resolve_cafe_for_user
from app.core.database import get_db
from app.core.security import ensure_user_can_access_cafe, require_staff
from app.models.domain import AuditStatus, Customer, KhataTransaction, KhataTransactionType, User
from app.schemas.admin import CustomerCreate, CustomerResponse, KhataTransactionRequest
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("", response_model=list[CustomerResponse])
async def list_customers(cafe_id: uuid.UUID | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[Customer]:
    resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    return (
        await db.execute(select(Customer).where(Customer.cafe_id == resolved_cafe_id).order_by(Customer.created_at.desc()))
    ).scalars().all()


@router.post("", response_model=CustomerResponse)
async def create_customer(payload: CustomerCreate, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> Customer:
    cafe_id = await resolve_cafe_for_user(db, user, payload.cafe_id)
    customer = Customer(**payload.model_dump(exclude={"cafe_id"}), cafe_id=cafe_id)
    db.add(customer)
    await db.commit()
    await db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(customer_id: uuid.UUID, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Customer:
    customer = await db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(staff, customer.cafe_id)
    return customer


async def _khata(customer_id: uuid.UUID, tx_type: KhataTransactionType, payload: KhataTransactionRequest, request: Request, db: AsyncSession, staff: User) -> Customer:
    customer = await db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(staff, customer.cafe_id)
    if tx_type == KhataTransactionType.charge:
        customer.khata_balance += payload.amount
        action = "khata.charge_added"
    elif tx_type == KhataTransactionType.payment:
        customer.khata_balance -= payload.amount
        action = "khata.payment_recorded"
    else:
        customer.khata_balance += payload.amount
        action = "khata.adjusted"
    db.add(KhataTransaction(customer_id=customer.id, type=tx_type, amount=payload.amount, description=payload.description, staff_id=staff.id))
    await write_audit_log(db, request=request, action=action, status=AuditStatus.success, actor=staff, resource_type="customer", resource_id=str(customer.id))
    await db.commit()
    await db.refresh(customer)
    return customer


@router.post("/{customer_id}/charge", response_model=CustomerResponse)
async def add_charge(customer_id: uuid.UUID, payload: KhataTransactionRequest, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Customer:
    return await _khata(customer_id, KhataTransactionType.charge, payload, request, db, staff)


@router.post("/{customer_id}/payment", response_model=CustomerResponse)
async def record_payment(customer_id: uuid.UUID, payload: KhataTransactionRequest, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Customer:
    return await _khata(customer_id, KhataTransactionType.payment, payload, request, db, staff)
