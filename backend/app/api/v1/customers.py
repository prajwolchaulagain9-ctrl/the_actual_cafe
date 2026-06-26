import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_staff
from app.models.domain import AuditStatus, Customer, KhataTransaction, KhataTransactionType, User
from app.schemas.admin import CustomerCreate, CustomerResponse, KhataTransactionRequest
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("", response_model=list[CustomerResponse])
async def list_customers(db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[Customer]:
    return (
        await db.execute(select(Customer).where(Customer.cafe_id == user.cafe_id).order_by(Customer.created_at.desc()))
    ).scalars().all()


@router.post("", response_model=CustomerResponse)
async def create_customer(payload: CustomerCreate, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> Customer:
    customer = Customer(**payload.model_dump(), cafe_id=user.cafe_id)
    db.add(customer)
    await db.commit()
    await db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(customer_id: uuid.UUID, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Customer:
    customer = await db.get(Customer, customer_id)
    if not customer or customer.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    return customer


async def _khata(customer_id: uuid.UUID, tx_type: KhataTransactionType, payload: KhataTransactionRequest, request: Request, db: AsyncSession, staff: User) -> Customer:
    customer = await db.get(Customer, customer_id)
    if not customer or customer.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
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
