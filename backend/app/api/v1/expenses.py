import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_cafe_manager, require_plan_feature, require_staff, utc_now
from app.models.domain import AuditStatus, Expense, Order, OrderStatus, PaymentStatus, User
from app.schemas.expenses import ExpenseCreate, ExpenseResponse, ExpenseSummaryResponse, ExpenseUpdate
from app.utils.audit import write_audit_log
from app.utils.validation import money

router = APIRouter(prefix="/expenses", tags=["expenses"], dependencies=[Depends(require_plan_feature("reports", require_staff))])

PAID_STATUSES = [OrderStatus.completed, OrderStatus.billed]


def _normalize_amount(value: Decimal | int | float | str | None) -> Decimal:
    return money(Decimal(str(value or 0)))


async def _require_expense_access(db: AsyncSession, user: User, expense_id: uuid.UUID, request: Request | None = None) -> Expense:
    expense = await db.get(Expense, expense_id)
    active_cafe_id = user.cafe_id
    if not expense or expense.cafe_id != active_cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    return expense


@router.get("", response_model=list[ExpenseResponse])
async def list_expenses(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[Expense]:
    cafe_id = user.cafe_id
    return (
        await db.execute(
            select(Expense).where(Expense.cafe_id == cafe_id).order_by(Expense.expense_date.desc(), Expense.created_at.desc())
        )
    ).scalars().all()


@router.post("", response_model=ExpenseResponse)
async def create_expense(
    request: Request,
    payload: ExpenseCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> Expense:
    expense = Expense(
        cafe_id=user.cafe_id,
        created_by=user.id,
        expense_date=payload.expense_date or utc_now(),
        **payload.model_dump(exclude={"expense_date"}),
    )
    db.add(expense)
    await write_audit_log(
        db,
        request=request,
        action="expense.created",
        status=AuditStatus.success,
        actor=user,
        resource_type="expense",
        resource_id=str(expense.id),
        new_value=payload.model_dump(mode="json"),
    )
    await db.commit()
    await db.refresh(expense)
    return expense


@router.put("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(
    expense_id: uuid.UUID,
    request: Request,
    payload: ExpenseUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> Expense:
    expense = await _require_expense_access(db, user, expense_id, request)
    old_value = ExpenseResponse.model_validate(expense).model_dump(mode="json")
    values = payload.model_dump(exclude_unset=True)
    if "expense_date" in values and values["expense_date"] is None:
        values["expense_date"] = utc_now()
    for key, value in values.items():
        setattr(expense, key, value)
    await write_audit_log(
        db,
        request=request,
        action="expense.updated",
        status=AuditStatus.success,
        actor=user,
        resource_type="expense",
        resource_id=str(expense.id),
        old_value=old_value,
        new_value=payload.model_dump(exclude_unset=True, mode="json"),
    )
    await db.commit()
    await db.refresh(expense)
    return expense


@router.delete("/{expense_id}")
async def delete_expense(
    expense_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> dict[str, str]:
    expense = await _require_expense_access(db, user, expense_id, request)
    await db.delete(expense)
    await write_audit_log(
        db,
        request=request,
        action="expense.deleted",
        status=AuditStatus.success,
        actor=user,
        resource_type="expense",
        resource_id=str(expense_id),
    )
    await db.commit()
    return {"message": "Expense deleted."}


@router.get("/summary", response_model=ExpenseSummaryResponse)
async def expense_summary(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> ExpenseSummaryResponse:
    cafe_id = user.cafe_id
    income_row = (
        await db.execute(
            select(func.coalesce(func.sum(Order.grand_total), 0), func.count(Order.id))
            .where(
                Order.cafe_id == cafe_id,
                Order.status.in_(PAID_STATUSES),
                Order.payment_status == PaymentStatus.paid,
            )
        )
    ).one()
    expense_rows = (
        await db.execute(
            select(Expense.category, func.coalesce(func.sum(Expense.amount), 0))
            .where(Expense.cafe_id == cafe_id)
            .group_by(Expense.category)
        )
    ).all()
    expense_count = await db.scalar(select(func.count(Expense.id)).where(Expense.cafe_id == cafe_id)) or 0
    expense_total = _normalize_amount(0)
    category_totals: dict[str, Decimal] = {}
    for category, total in expense_rows:
        normalized = _normalize_amount(total)
        category_totals[category.value] = normalized
        expense_total += normalized
    income = _normalize_amount(income_row[0])
    return ExpenseSummaryResponse(
        income=income,
        expenses=expense_total,
        net_profit=money(income - expense_total),
        expense_count=int(expense_count),
        category_totals=category_totals,
    )
