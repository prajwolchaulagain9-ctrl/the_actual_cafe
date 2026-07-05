"""
QR scan recording, streak logic, and analytics.

Flow on every QR scan (POST /scans/record):
1. Record a QrScanEvent row.
2. If the caller is an authenticated customer:
   a. Look up or create their CustomerStreak.
   b. Apply daily streak logic: same calendar day → no-op; yesterday → streak+1; gap ≥2 → reset to 1.
   c. Update longest_streak and total_check_ins.
   d. Check if the new streak day matches an active StreakMilestone → award loyalty points.
"""
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import get_optional_current_user, require_cafe_manager, require_platform_admin, utc_now
from app.models.domain import AuditStatus, CustomerStreak, LoyaltyLedger, LoyaltyLedgerType, QrScanEvent, StreakMilestone, Table, User
from app.utils.validation import money
from decimal import Decimal

from app.utils.audit import emit_structured_event, write_audit_log

router = APIRouter(prefix="/scans", tags=["scans"])


class ScanRecordRequest(BaseModel):
    qr_token: str | None = Field(default=None, max_length=64, pattern=r"^[A-Fa-f0-9]{0,64}$")
    table_id: str | None = Field(default=None, max_length=64)
    session_id: str | None = Field(default=None, max_length=128, pattern=r"^[A-Za-z0-9:-]*$")


class MilestoneRequest(BaseModel):
    day_number: int = Field(ge=1, le=365)
    points_reward: int = Field(ge=0, le=100000)
    is_active: bool = True
    reset_after: int = Field(default=7, ge=1, le=365)


def _today_utc() -> datetime:
    return utc_now().replace(hour=0, minute=0, second=0, microsecond=0)


def _same_day(a: datetime, b: datetime) -> bool:
    return a.astimezone(UTC).date() == b.astimezone(UTC).date()


async def _upsert_streak(db: AsyncSession, user_id: uuid.UUID) -> tuple[CustomerStreak, int]:
    """Update streak and return (streak_row, milestone_day_just_reached_or_0)."""
    # Serialize concurrent scans for this user so N parallel requests on the same
    # day cannot each increment the streak / re-award the milestone (point farming).
    bind = db.get_bind()
    if bind and bind.dialect.name == "postgresql":
        await db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:k))"), {"k": f"streak:{user_id}"})
    streak = (await db.execute(select(CustomerStreak).where(CustomerStreak.customer_user_id == user_id))).scalar_one_or_none()
    if not streak:
        streak = CustomerStreak(customer_user_id=user_id, current_streak=0, longest_streak=0, total_check_ins=0)
        db.add(streak)
        await db.flush()

    today = _today_utc()
    last = streak.last_scan_date

    if last and _same_day(last, today):
        return streak, 0  # Already checked in today — no increment

    if last and _same_day(last, today - timedelta(days=1)):
        streak.current_streak += 1
    else:
        streak.current_streak = 1  # New streak or reset

    streak.total_check_ins += 1
    streak.last_scan_date = today
    if streak.current_streak > streak.longest_streak:
        streak.longest_streak = streak.current_streak

    # Check for milestone
    milestone = (
        await db.execute(
            select(StreakMilestone).where(
                and_(StreakMilestone.day_number == streak.current_streak, StreakMilestone.is_active.is_(True))
            )
        )
    ).scalar_one_or_none()

    milestone_day = 0
    if milestone:
        db.add(LoyaltyLedger(
            user_id=user_id,
            type=LoyaltyLedgerType.earn,
            points=milestone.points_reward,
            amount_npr=money(Decimal("0.00")),
            description=f"🔥 {streak.current_streak}-day streak bonus",
        ))
        milestone_day = milestone.day_number

        # Reset streak after max day if configured
        if streak.current_streak >= milestone.reset_after:
            streak.current_streak = 0

    return streak, milestone_day


@router.post("/record")
@limiter.limit("20/minute")
async def record_scan(
    request: Request,
    request_body: ScanRecordRequest,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
) -> dict:
    """Record a QR scan event and update streak for logged-in customers."""
    table_id: uuid.UUID | None = None
    if request_body.table_id:
        try:
            table_id = uuid.UUID(request_body.table_id)
        except ValueError:
            pass

    event = QrScanEvent(
        customer_user_id=user.id if user else None,
        table_id=table_id,
        session_id=request_body.session_id,
        qr_token=request_body.qr_token,
        scanned_at=utc_now(),
    )
    db.add(event)

    await db.flush()  # Lock in the scan event before the streak savepoint

    milestone_day = 0
    streak_data: dict = {}
    if user and user.role.value == "customer":
        try:
            async with db.begin_nested():
                streak, milestone_day = await _upsert_streak(db, user.id)
                streak_data = {
                    "current_streak": streak.current_streak,
                    "total_check_ins": streak.total_check_ins,
                    "longest_streak": streak.longest_streak,
                }
        except Exception:
            pass  # Streak savepoint rolled back; scan event still in outer transaction

    emit_structured_event(
        "qr.scan_recorded",
        qr_token=request_body.qr_token,
        table_id=str(table_id) if table_id else None,
        actor_id=str(user.id) if user else None,
        actor_role=user.role.value if user else None,
        milestone_reached=milestone_day,
        **streak_data,
    )
    await write_audit_log(
        db,
        request=request,
        action="qr.scan_recorded",
        status=AuditStatus.success,
        actor=user,
        resource_type="table" if table_id else "qr_token",
        resource_id=str(table_id) if table_id else (request_body.qr_token or request_body.session_id),
        new_value={
            "qr_token": request_body.qr_token,
            "table_id": str(table_id) if table_id else None,
            "milestone_reached": milestone_day,
            **streak_data,
        },
    )
    await db.commit()
    return {"ok": True, "milestone_reached": milestone_day, **streak_data}


@router.get("/my-streak")
async def my_streak(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_optional_current_user),
) -> dict:
    """Get the caller's streak info plus next milestone."""
    if not user or user.role.value != "customer":
        return {"current_streak": 0, "longest_streak": 0, "total_check_ins": 0, "next_milestone": None, "last_7_days": []}

    streak = (await db.execute(select(CustomerStreak).where(CustomerStreak.customer_user_id == user.id))).scalar_one_or_none()
    current = streak.current_streak if streak else 0
    longest = streak.longest_streak if streak else 0
    total = streak.total_check_ins if streak else 0
    last_scan = streak.last_scan_date if streak else None

    # Next milestone at or above current streak
    milestones = (await db.execute(
        select(StreakMilestone).where(
            and_(StreakMilestone.day_number > current, StreakMilestone.is_active.is_(True))
        ).order_by(StreakMilestone.day_number).limit(1)
    )).scalar_one_or_none()

    next_milestone = None
    if milestones:
        next_milestone = {"day": milestones.day_number, "points": milestones.points_reward, "days_away": milestones.day_number - current}

    # Last 7 calendar days — did the customer scan?
    today = _today_utc()
    days = [(today - timedelta(days=i)).date() for i in range(6, -1, -1)]
    scan_dates = set(
        r.date() for r in (await db.execute(
            select(func.date_trunc('day', QrScanEvent.scanned_at).label("d")).where(
                and_(QrScanEvent.customer_user_id == user.id, QrScanEvent.scanned_at >= today - timedelta(days=7))
            ).distinct()
        )).scalars().all()
    ) if streak else set()

    # Ensure last_scan timezone awareness
    if last_scan and last_scan.tzinfo is None:
        last_scan = last_scan.replace(tzinfo=UTC)

    last_7_days = [
        {"date": str(d), "checked_in": d in scan_dates}
        for d in days
    ]

    return {
        "current_streak": current,
        "longest_streak": longest,
        "total_check_ins": total,
        "last_scan_date": last_scan.isoformat() if last_scan else None,
        "next_milestone": next_milestone,
        "last_7_days": last_7_days,
    }


@router.get("/analytics")
async def scan_analytics(
    days: int = Query(default=30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> dict:
    """Admin: scan counts per table and peak hours."""
    since = utc_now() - timedelta(days=days)

    # Scans per table
    per_table = (await db.execute(
        select(
            QrScanEvent.table_id,
            Table.name,
            func.count(QrScanEvent.id).label("total_scans"),
            func.count(QrScanEvent.customer_user_id.distinct()).label("unique_customers"),
        )
        .outerjoin(Table, QrScanEvent.table_id == Table.id)
        .where(QrScanEvent.scanned_at >= since, Table.cafe_id == user.cafe_id)
        .group_by(QrScanEvent.table_id, Table.name)
        .order_by(func.count(QrScanEvent.id).desc())
    )).all()

    # Peak hours (0–23)
    peak_hours = (await db.execute(
        select(func.extract("hour", QrScanEvent.scanned_at).label("h"), func.count(QrScanEvent.id).label("c"))
        .join(Table, QrScanEvent.table_id == Table.id)
        .where(QrScanEvent.scanned_at >= since, Table.cafe_id == user.cafe_id)
        .group_by(func.extract("hour", QrScanEvent.scanned_at))
        .order_by(func.extract("hour", QrScanEvent.scanned_at))
    )).all()

    return {
        "period_days": days,
        "per_table": [
            {"table_id": str(r.table_id), "table_name": r.name or "Unknown", "total_scans": r.total_scans, "unique_customers": r.unique_customers}
            for r in per_table
        ],
        "peak_hours": [{"hour": int(r.h), "scans": r.c} for r in peak_hours],
    }


# ── Streak milestone admin CRUD ──────────────────────────────────────────────

@router.get("/milestones")
async def list_milestones(db: AsyncSession = Depends(get_db), _: User = Depends(require_cafe_manager)) -> list[dict]:
    rows = (await db.execute(select(StreakMilestone).order_by(StreakMilestone.day_number))).scalars().all()
    return [{"id": str(r.id), "day_number": r.day_number, "points_reward": r.points_reward, "is_active": r.is_active, "reset_after": r.reset_after} for r in rows]


@router.post("/milestones")
async def create_milestone(body: MilestoneRequest, db: AsyncSession = Depends(get_db), _: User = Depends(require_platform_admin)) -> dict:
    m = StreakMilestone(day_number=body.day_number, points_reward=body.points_reward, is_active=body.is_active, reset_after=body.reset_after)
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return {"id": str(m.id), "day_number": m.day_number, "points_reward": m.points_reward, "is_active": m.is_active, "reset_after": m.reset_after}


@router.patch("/milestones/{milestone_id}")
async def update_milestone(milestone_id: uuid.UUID, body: dict, db: AsyncSession = Depends(get_db), _: User = Depends(require_platform_admin)) -> dict:
    m = await db.get(StreakMilestone, milestone_id)
    if not m:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Milestone not found."})
    for key in ("day_number", "points_reward", "is_active", "reset_after"):
        if key in body:
            setattr(m, key, body[key])
    await db.commit()
    await db.refresh(m)
    return {"id": str(m.id), "day_number": m.day_number, "points_reward": m.points_reward, "is_active": m.is_active, "reset_after": m.reset_after}


@router.delete("/milestones/{milestone_id}")
async def delete_milestone(milestone_id: uuid.UUID, db: AsyncSession = Depends(get_db), _: User = Depends(require_platform_admin)) -> dict:
    m = await db.get(StreakMilestone, milestone_id)
    if not m:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Milestone not found."})
    await db.delete(m)
    await db.commit()
    return {"message": "Deleted."}
