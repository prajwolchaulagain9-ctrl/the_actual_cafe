import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import CAFE_STAFF_ROLES, get_current_user, get_optional_current_user, require_cafe_manager, require_staff, user_has_role, user_is_customer, utc_now, user_is_platform_admin
from app.models.domain import AuditStatus, Order, Review, ReviewStatus, User
from app.schemas.reviews import ReviewCreate, ReviewModerationUpdate, ReviewReplyCreate, ReviewResponse
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/reviews", tags=["reviews"])


def serialize_review(review: Review) -> ReviewResponse:
    response = ReviewResponse.model_validate(review)
    response.customer_name = review.customer_user.name if review.customer_user else None
    return response


@router.get("", response_model=list[ReviewResponse])
async def list_reviews(
    status: ReviewStatus | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
) -> list[ReviewResponse]:
    query = select(Review).options(selectinload(Review.customer_user)).order_by(Review.created_at.desc())
    is_manager = user_has_role(user, CAFE_STAFF_ROLES)
    if user and user.cafe_id:
        query = query.where(Review.cafe_id == user.cafe_id)
    elif user_is_customer(user):
        query = query.where(Review.customer_user_id == user.id)
    if status:
        query = query.where(Review.status == status)
    elif not user or (not user_is_platform_admin(user) and not is_manager):
        query = query.where(Review.status == ReviewStatus.published)
    return [serialize_review(review) for review in (await db.execute(query)).scalars().all()]


@router.post("", response_model=ReviewResponse)
async def create_review(
    request: Request,
    payload: ReviewCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ReviewResponse:
    if not user_is_customer(user):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Only customers can submit reviews."})
    cafe_id = user.cafe_id
    if payload.order_id:
        order = await db.get(Order, payload.order_id)
        if not order or order.customer_user_id != user.id:
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You can only review your own orders."})
        cafe_id = order.cafe_id
    if cafe_id is None:
        # A customer account is not tied to a single cafe, so a review must be
        # linked to one of their orders to know which cafe it belongs to.
        raise HTTPException(status_code=422, detail={"code": "ORDER_REQUIRED", "message": "Please choose the order you'd like to review."})
    if payload.order_id:
        existing = (
            await db.execute(
                select(Review.id).where(Review.customer_user_id == user.id, Review.order_id == payload.order_id).limit(1)
            )
        ).scalar_one_or_none()
        if existing:
            raise HTTPException(status_code=409, detail={"code": "REVIEW_EXISTS", "message": "You have already reviewed this order."})
    review = Review(cafe_id=cafe_id, customer_user_id=user.id, **payload.model_dump())
    db.add(review)
    await write_audit_log(
        db,
        request=request,
        action="review.created",
        status=AuditStatus.success,
        actor=user,
        resource_type="review",
        resource_id=str(review.id),
        new_value=payload.model_dump(mode="json"),
    )
    await db.commit()
    review = (
        await db.execute(select(Review).where(Review.id == review.id).options(selectinload(Review.customer_user)))
    ).scalar_one()
    return serialize_review(review)


@router.patch("/{review_id}/moderation", response_model=ReviewResponse)
async def moderate_review(
    review_id: uuid.UUID,
    request: Request,
    payload: ReviewModerationUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_manager),
) -> ReviewResponse:
    review = (
        await db.execute(select(Review).where(Review.id == review_id).options(selectinload(Review.customer_user)))
    ).scalar_one_or_none()
    if not review or review.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Review not found."})
    old_value = {"status": review.status.value}
    review.status = payload.status
    await write_audit_log(
        db,
        request=request,
        action="review.moderated",
        status=AuditStatus.success,
        actor=admin,
        resource_type="review",
        resource_id=str(review.id),
        old_value=old_value,
        new_value=payload.model_dump(mode="json"),
    )
    await db.commit()
    await db.refresh(review)
    return serialize_review(review)


@router.post("/{review_id}/reply", response_model=ReviewResponse)
async def reply_to_review(
    review_id: uuid.UUID,
    request: Request,
    payload: ReviewReplyCreate,
    db: AsyncSession = Depends(get_db),
    staff: User = Depends(require_staff),
) -> ReviewResponse:
    review = (
        await db.execute(select(Review).where(Review.id == review_id).options(selectinload(Review.customer_user)))
    ).scalar_one_or_none()
    if not review or review.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Review not found."})
    old_value = {"owner_reply": review.owner_reply}
    review.owner_reply = payload.owner_reply
    review.replied_by_id = staff.id
    review.replied_at = utc_now()
    await write_audit_log(
        db,
        request=request,
        action="review.replied",
        status=AuditStatus.success,
        actor=staff,
        resource_type="review",
        resource_id=str(review.id),
        old_value=old_value,
        new_value=payload.model_dump(mode="json"),
    )
    await db.commit()
    await db.refresh(review)
    return serialize_review(review)