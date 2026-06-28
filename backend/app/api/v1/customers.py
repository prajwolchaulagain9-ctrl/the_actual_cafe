import uuid
from datetime import UTC, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_staff
from app.models.domain import AuditStatus, Customer, KhataTransaction, KhataTransactionType, Order, OrderStatus, PaymentStatus, QrScanEvent, Table, User
from app.schemas.admin import CustomerCreate, CustomerResponse, KhataTransactionRequest
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/customers", tags=["customers"])


async def sync_customer_directory(db: AsyncSession, cafe_id: uuid.UUID) -> None:
    """Materialize cafe CRM rows from paid orders and logged-in QR scans."""
    order_rows = (
        await db.execute(
            select(
                Order.customer_user_id,
                func.count(Order.id),
                func.coalesce(func.sum(Order.grand_total), 0),
                func.min(Order.created_at),
            )
            .where(
                Order.cafe_id == cafe_id,
                Order.customer_user_id.is_not(None),
                Order.status == OrderStatus.completed,
                Order.payment_status == PaymentStatus.paid,
            )
            .group_by(Order.customer_user_id)
        )
    ).all()

    changed = False
    for user_id, visits, spent, first_seen in order_rows:
        customer = (await db.execute(select(Customer).where(Customer.user_id == user_id))).scalar_one_or_none()
        order_user = await db.get(User, user_id)
        if customer:
            if customer.cafe_id == cafe_id:
                customer.total_visits = int(visits or 0)
                customer.total_spent = Decimal(str(spent or "0.00"))
                changed = True
            continue
        if not order_user or not order_user.phone:
            continue
        db.add(Customer(
            cafe_id=cafe_id,
            user_id=user_id,
            name=order_user.name,
            phone=order_user.phone,
            email=order_user.email,
            total_visits=int(visits or 0),
            total_spent=Decimal(str(spent or "0.00")),
            khata_balance=Decimal("0.00"),
            created_at=first_seen or order_user.created_at or datetime.now(UTC),
        ))
        changed = True

    phone_order_rows = (
        await db.execute(
            select(
                Order.customer_phone,
                func.count(Order.id),
                func.coalesce(func.sum(Order.grand_total), 0),
                func.min(Order.created_at),
            )
            .where(
                Order.cafe_id == cafe_id,
                Order.customer_phone.is_not(None),
                Order.status == OrderStatus.completed,
                Order.payment_status == PaymentStatus.paid,
            )
            .group_by(Order.customer_phone)
        )
    ).all()

    for phone, visits, spent, first_seen in phone_order_rows:
        if not phone:
            continue
        exists = (await db.execute(select(Customer).where(Customer.phone == phone))).scalar_one_or_none()
        if exists:
            if exists.cafe_id == cafe_id:
                exists.total_visits = max(exists.total_visits, int(visits or 0))
                exists.total_spent = max(exists.total_spent, Decimal(str(spent or "0.00")))
                changed = True
            continue
        db.add(Customer(
            cafe_id=cafe_id,
            user_id=None,
            name=None,
            phone=phone,
            email=None,
            total_visits=int(visits or 0),
            total_spent=Decimal(str(spent or "0.00")),
            khata_balance=Decimal("0.00"),
            created_at=first_seen or datetime.now(UTC),
        ))
        changed = True
    scan_users = (
        await db.execute(
            select(User, func.min(QrScanEvent.scanned_at))
            .join(QrScanEvent, QrScanEvent.customer_user_id == User.id)
            .join(Table, Table.id == QrScanEvent.table_id)
            .outerjoin(Customer, Customer.user_id == User.id)
            .where(
                Table.cafe_id == cafe_id,
                User.phone.is_not(None),
                Customer.id.is_(None),
            )
            .group_by(User.id)
        )
    ).all()

    for scan_user, first_seen in scan_users:
        existing_phone = (await db.execute(select(Customer).where(Customer.phone == scan_user.phone))).scalar_one_or_none()
        if existing_phone:
            continue
        db.add(Customer(
            cafe_id=cafe_id,
            user_id=scan_user.id,
            name=scan_user.name,
            phone=scan_user.phone or "",
            email=scan_user.email,
            total_visits=0,
            total_spent=Decimal("0.00"),
            khata_balance=Decimal("0.00"),
            created_at=first_seen or scan_user.created_at or datetime.now(UTC),
        ))
        changed = True

    if changed:
        await db.commit()


@router.get("", response_model=list[CustomerResponse])
async def list_customers(db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[Customer]:
    await sync_customer_directory(db, user.cafe_id)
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
