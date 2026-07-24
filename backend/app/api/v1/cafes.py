import re
import secrets
import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import func, literal_column, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import (
    get_optional_current_user,
    get_branch_context,
    hash_password,
    remember_password,
    require_cafe_manager,
    require_platform_admin,
    utc_now,
)
from app.core.security import require_staff
from app.models.domain import (
    AuditStatus,
    Cafe,
    CafeBrand,
    CafeRequest,
    CafeRequestStatus,
    CafeSettings,
    Category,
    Customer,
    MenuItem,
    Order,
    OrderItem,
    OrderStatus,
    Review,
    ReviewStatus,
    Table,
    User,
    UserRole,
)
from app.schemas.auth import validate_password_policy
from app.schemas.cafes import (
    BrandBranchesResponse,
    CafeBrandResponse,
    CafeBranchCreate,
    CafeBranchResponse,
    CafeLoginResolveResponse,
    CafeProfileResponse,
    CafeProfileUpdate,
    CafePublicResponse,
    CafeRegisterRequest,
    CafeRegisterResponse,
    CafeRequestCreate,
    LocaleSettingsUpdate,
    PublicMenuResponse,
    normalize_customer_theme,
)
from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.services.email import (
    send_cafe_request_acknowledgment,
    send_cafe_request_admin_notification,
)
from app.services.translation import get_translations_for_locale, translate_category, translate_menu_item
from app.utils.audit import write_audit_log
from app.utils.urls import get_public_frontend_origin
from app.utils.background import fire_and_forget
from app.utils.plans import can_use_feature, days_remaining, sync_plan_status, trial_expires_at

router = APIRouter(prefix="/cafe", tags=["cafe"])


async def _get_brand_for_user(db: AsyncSession, user: User) -> CafeBrand | None:
    if user.cafe_id:
        stmt = select(Cafe).options(selectinload(Cafe.brand)).where(Cafe.id == user.cafe_id)
        cafe = (await db.execute(stmt)).scalar_one_or_none()
        return cafe.brand if cafe else None
    return None


async def _get_branch_for_user(db: AsyncSession, user: User, branch_id: uuid.UUID | None = None) -> Cafe | None:
    resolved_id = branch_id or user.cafe_id
    if resolved_id is None:
        return None
    return await db.get(Cafe, resolved_id)


async def _resolve_active_branch_id(db: AsyncSession, user: User, request: Request | None = None) -> uuid.UUID | None:
    if user.role == UserRole.branch_admin:
        return user.cafe_id
    requested_branch = get_branch_context(request) if request else None
    if not requested_branch:
        return user.cafe_id
    branch = await db.get(Cafe, requested_branch)
    if not branch:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Branch not found."})
    if user.role == UserRole.platform_admin:
        return branch.id
    brand = await _get_brand_for_user(db, user)
    if not brand or branch.brand_id != brand.id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have access to that branch."})
    return branch.id


async def _branch_response(db: AsyncSession, cafe: Cafe) -> CafeBranchResponse:
    settings = await get_cafe_settings(db, cafe.id)
    return CafeBranchResponse(
        id=cafe.id,
        brand_id=cafe.brand_id,
        name=cafe.name,
        slug=cafe.slug,
        admin_login_token=cafe.admin_login_token,
        is_active=cafe.is_active,
        plan_tier=cafe.plan_tier,
        plan_expires_at=cafe.plan_expires_at,
        days_remaining=days_remaining(cafe.plan_expires_at),
        address=settings.address if settings else None,
        phone=settings.phone if settings else None,
        email=settings.email if settings else None,
        created_at=cafe.created_at,
        max_tables=cafe.max_tables,
    )


async def _brand_payload(
    db: AsyncSession,
    brand: CafeBrand,
    active_branch_id: uuid.UUID | None = None,
    branch_limit: uuid.UUID | None = None,
) -> BrandBranchesResponse:
    branch_query = select(Cafe).where(Cafe.brand_id == brand.id).order_by(Cafe.created_at)
    if branch_limit:
        branch_query = branch_query.where(Cafe.id == branch_limit)
    branch_rows = (await db.execute(branch_query)).scalars().all()
    branches = [await _branch_response(db, cafe) for cafe in branch_rows]
    return BrandBranchesResponse(
        brand=CafeBrandResponse(
            id=brand.id,
            name=brand.name,
            slug=brand.slug,
            owner_user_id=brand.owner_user_id,
            branches=branches,
        ),
        active_branch_id=active_branch_id,
    )


async def get_cafe_settings(db: AsyncSession, cafe_id: uuid.UUID | None = None) -> CafeSettings | None:
    query = select(CafeSettings)
    if cafe_id is not None:
        query = query.where(CafeSettings.cafe_id == cafe_id)
    else:
        query = query.order_by(CafeSettings.id).limit(1)
    return (await db.execute(query)).scalar_one_or_none()


def _profile_from_settings(settings: CafeSettings, cafe: Cafe | None = None) -> CafeProfileResponse:
    return CafeProfileResponse(
        name=settings.cafe_name,
        name_ne=settings.cafe_name_ne,
        description=settings.description,
        address=settings.address,
        phone=settings.phone,
        email=settings.email,
        image_url=settings.image_url,
        image_public_id=settings.image_public_id,
        logo_url=settings.logo_url,
        customer_theme=normalize_customer_theme(settings.customer_theme),
        plan_tier=cafe.plan_tier if cafe else "trial",
        plan_expires_at=cafe.plan_expires_at if cafe else None,
        days_remaining=days_remaining(cafe.plan_expires_at) if cafe else None,
    )




@router.get("/branches", response_model=BrandBranchesResponse)
async def get_my_brand_branches(
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> BrandBranchesResponse:
    brand = await _get_brand_for_user(db, user)
    if not brand:
        raise HTTPException(status_code=404, detail={"code": "NO_BRAND", "message": "No cafe brand is configured."})
    active_branch_id = await _resolve_active_branch_id(db, user, request)
    branch_limit = user.cafe_id if user.role == UserRole.branch_admin else None
    return await _brand_payload(db, brand, active_branch_id=active_branch_id, branch_limit=branch_limit)


@router.post("/branches", response_model=CafeBranchResponse, status_code=status.HTTP_201_CREATED)
async def create_branch(
    payload: CafeBranchCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> CafeBranchResponse:
    if user.role == UserRole.branch_admin:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Branch admins cannot create branches."})
    brand = await _get_brand_for_user(db, user)
    if not brand:
        raise HTTPException(status_code=404, detail={"code": "NO_BRAND", "message": "No cafe brand is configured."})
    if brand.max_branches is not None:
        branch_count = await db.scalar(select(func.count(Cafe.id)).where(Cafe.brand_id == brand.id)) or 0
        if branch_count >= brand.max_branches:
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "BRANCH_LIMIT_REACHED",
                    "message": f"This brand is limited to {brand.max_branches} branch{'es' if brand.max_branches != 1 else ''}. Contact support to increase your limit.",
                },
            )
    slug = _generate_slug(payload.name)
    suffix = secrets.token_hex(4)
    base_slug = slug
    admin_login_token = f"{slug}-{suffix}"
    counter = 1
    while await db.scalar(select(Cafe).where(Cafe.slug == slug)):
        slug = f"{base_slug}-{counter}"
        admin_login_token = f"{slug}-{suffix}"
        counter += 1
    branch = Cafe(
        brand_id=brand.id,
        name=payload.name.strip(),
        slug=slug,
        admin_login_token=admin_login_token,
        is_active=True,
        plan_tier=(await db.get(Cafe, user.cafe_id)).plan_tier if user.cafe_id else "trial",
        plan_expires_at=(await db.get(Cafe, user.cafe_id)).plan_expires_at if user.cafe_id else None,
    )
    db.add(branch)
    await db.flush()
    settings = CafeSettings(cafe_id=branch.id, cafe_name=payload.name.strip(), email=payload.email, phone=payload.phone)
    db.add(settings)
    await db.commit()
    await db.refresh(branch)
    return await _branch_response(db, branch)


@router.get("/profile", response_model=CafeProfileResponse)
async def get_cafe_profile(
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
) -> CafeProfileResponse:
    active_branch_id = await _resolve_active_branch_id(db, user, request) if user else None
    cafe = await db.get(Cafe, active_branch_id) if active_branch_id else None
    if cafe:
        sync_plan_status(cafe)
        await db.commit()
    settings = await get_cafe_settings(db, active_branch_id if active_branch_id else None)
    if not settings:
        raise HTTPException(status_code=404, detail={"code": "NO_CAFE", "message": "No cafe profile is configured."})
    return _profile_from_settings(settings, cafe)


@router.put("/profile", response_model=CafeProfileResponse)
async def update_cafe_profile(
    request: Request,
    payload: CafeProfileUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_manager),
) -> CafeProfileResponse:
    active_branch_id = await _resolve_active_branch_id(db, admin, request)
    settings = await get_cafe_settings(db, active_branch_id)
    if not settings:
        settings = CafeSettings(cafe_id=active_branch_id, cafe_name=payload.name or "My Cafe")
        db.add(settings)
        await db.flush()
    cafe = await db.get(Cafe, active_branch_id) if active_branch_id else None
    old_value = _profile_from_settings(settings, cafe).model_dump(mode="json")
    field_map = {
        "name": "cafe_name",
        "name_ne": "cafe_name_ne",
        "description": "description",
        "address": "address",
        "phone": "phone",
        "email": "email",
        "image_url": "image_url",
        "image_public_id": "image_public_id",
        "logo_url": "logo_url",
        "customer_theme": "customer_theme",
    }
    values = payload.model_dump(exclude_unset=True)
    if "customer_theme" in values:
        if cafe:
            sync_plan_status(cafe)
        if not cafe or not cafe.is_active or not can_use_feature(cafe.plan_tier, "customer_theme"):
            raise HTTPException(status_code=403, detail={"code": "FEATURE_LOCKED", "message": "Customer theme customization requires the Business plan."})
        values["customer_theme"] = normalize_customer_theme(values["customer_theme"])
    for key, value in values.items():
        setattr(settings, field_map[key], value)
    await write_audit_log(
        db,
        request=request,
        action="cafe.profile_updated",
        status=AuditStatus.success,
        actor=admin,
        resource_type="cafe",
        resource_id=str(settings.id),
        old_value=old_value,
        new_value=payload.model_dump(exclude_unset=True, mode="json"),
    )
    await db.commit()
    await db.refresh(settings)
    if cafe:
        await db.refresh(cafe)
    return _profile_from_settings(settings, cafe)


async def _dashboard_overview_for_cafes(db: AsyncSession, cafe_ids: list[uuid.UUID]) -> dict:
    paid_statuses = [OrderStatus.completed, OrderStatus.billed]

    today_start = utc_now().replace(hour=0, minute=0, second=0, microsecond=0)
    yesterday_start = today_start - timedelta(days=1)

    today_row = (await db.execute(
        select(func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0))
        .where(Order.cafe_id.in_(cafe_ids), Order.status.in_(paid_statuses), Order.created_at >= today_start)
    )).one()

    yesterday_row = (await db.execute(
        select(func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0))
        .where(Order.cafe_id.in_(cafe_ids), Order.status.in_(paid_statuses),
               Order.created_at >= yesterday_start, Order.created_at < today_start)
    )).one()

    pending_count = await db.scalar(
        select(func.count(Order.id)).where(
            Order.cafe_id.in_(cafe_ids),
            Order.status.not_in(paid_statuses + [OrderStatus.cancelled])
        )
    ) or 0

    alltime_row = (await db.execute(
        select(func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0), func.coalesce(func.avg(Order.grand_total), 0))
        .where(Order.cafe_id.in_(cafe_ids), Order.status.in_(paid_statuses))
    )).one()

    total_customers = await db.scalar(
        select(func.count(Customer.id)).where(Customer.cafe_id.in_(cafe_ids))
    ) or 0

    seven_days_ago = today_start - timedelta(days=6)
    order_day = func.date_trunc(literal_column("'day'"), Order.created_at)
    spark_rows = (await db.execute(
        select(
            order_day.label("day"),
            func.count(Order.id).label("orders"),
            func.coalesce(func.sum(Order.grand_total), 0).label("revenue"),
        )
        .where(Order.cafe_id.in_(cafe_ids), Order.status.in_(paid_statuses), Order.created_at >= seven_days_ago)
        .group_by(order_day)
        .order_by(order_day)
    )).all()

    spark_map = {row.day.date(): {"orders": row.orders, "revenue": float(row.revenue)} for row in spark_rows}
    sparkline = []
    for i in range(7):
        d = (today_start - timedelta(days=6 - i)).date()
        entry = spark_map.get(d, {"orders": 0, "revenue": 0.0})
        sparkline.append({"day": d.strftime("%a"), "date": d.isoformat(), **entry})

    top_item_row = (await db.execute(
        select(MenuItem.name_en, func.sum(OrderItem.quantity).label("qty"))
        .join(OrderItem, OrderItem.menu_item_id == MenuItem.id)
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.cafe_id.in_(cafe_ids), Order.status.in_(paid_statuses), Order.created_at >= today_start)
        .group_by(MenuItem.name_en)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(1)
    )).first()

    return {
        "today_orders": today_row[0],
        "today_revenue": float(today_row[1]),
        "yesterday_orders": yesterday_row[0],
        "yesterday_revenue": float(yesterday_row[1]),
        "pending_orders": pending_count,
        "total_orders": alltime_row[0],
        "total_revenue": float(alltime_row[1]),
        "avg_order_value": float(alltime_row[2]),
        "total_customers": total_customers,
        "sparkline": sparkline,
        "top_item_today": {"name": top_item_row[0], "qty": top_item_row[1]} if top_item_row else None,
    }


@router.get("/dashboard-overview")
async def get_dashboard_overview(
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> dict:
    """Lightweight dashboard overview — available at analytics_basic tier (all plans)."""
    cafe_id = await _resolve_active_branch_id(db, user, request)
    if cafe_id is None:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Branch not found."})
    return await _dashboard_overview_for_cafes(db, [cafe_id])


@router.get("/brand-overview")
async def get_brand_overview(
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> dict:
    brand = await _get_brand_for_user(db, user)
    if not brand:
        raise HTTPException(status_code=404, detail={"code": "NO_BRAND", "message": "No cafe brand is configured."})
    cafe_ids = list((await db.execute(select(Cafe.id).where(Cafe.brand_id == brand.id))).scalars().all())
    return await _dashboard_overview_for_cafes(db, cafe_ids)


@router.get("/public-menu", response_model=PublicMenuResponse)
async def get_public_menu(
    table_id: uuid.UUID | None = None,
    locale: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> PublicMenuResponse:
    table = None
    cafe_id = None
    if table_id:
        table = (await db.execute(select(Table).where(Table.id == table_id))).scalar_one_or_none()
        if not table:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})
        cafe_id = table.cafe_id

    settings = await get_cafe_settings(db, cafe_id)
    if cafe_id is None and settings is not None:
        cafe_id = settings.cafe_id
    cafe = (await db.execute(select(Cafe).options(selectinload(Cafe.brand)).where(Cafe.id == cafe_id))).scalar_one_or_none() if cafe_id is not None else None
    if cafe:
        sync_plan_status(cafe)
    public_theme = normalize_customer_theme(settings.customer_theme if settings and cafe and cafe.is_active and can_use_feature(cafe.plan_tier, "customer_theme") else None)
    public_cafe_name = cafe.brand.name if cafe and cafe.brand else (settings.cafe_name if settings else None)

    categories_query = (
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.sort_order, Category.name_en)
    )
    items_query = (
        select(MenuItem)
        .where(MenuItem.is_available.is_(True))
        .order_by(MenuItem.name_en)
    )
    if cafe_id is not None:
        categories_query = categories_query.where(Category.cafe_id == cafe_id)
        items_query = items_query.where(MenuItem.cafe_id == cafe_id)
    else:
        categories_query = categories_query.where(Category.cafe_id.is_(None))
        items_query = items_query.where(MenuItem.cafe_id.is_(None))

    categories = (await db.execute(categories_query)).scalars().all()
    items = (await db.execute(items_query)).scalars().all()

    # Validate the requested locale is actually enabled for this cafe.
    # This is a pure DB-read path; the Google Translate API is NEVER called here.
    # Translation is triggered only by owner/manager write endpoints (create/update
    # menu items, update locale settings, trigger bulk translation).
    # We still validate so customers cannot probe arbitrary locale strings.
    allowed_locales: list[str] = settings.enabled_locales if settings else ["en", "ne"]
    if locale and locale not in allowed_locales:
        # Silently fall back to English rather than returning a 400 to the customer.
        locale = None

    # Translation kill-switch: when allow_translation is False on the cafe, we serve
    # no translated fields even if rows exist in menu_translations.  This means the
    # Super Admin toggle behaves as a real on/off switch for both write (no new API
    # calls) and read (no existing cached translations returned) paths.
    # Nepali ("ne") is stored in native model columns and is always available.
    translation_enabled = bool(cafe and cafe.allow_translation)

    # Fetch translations for the requested locale
    category_translations: dict = {}
    item_translations: dict = {}
    if locale and locale not in ("en",):
        category_ids = [c.id for c in categories]
        item_ids = [i.id for i in items]
        if locale == "ne":
            # Nepali is stored in the model columns directly — no translation table lookup.
            # Nepali is always served regardless of allow_translation since it uses
            # native columns, not the Google Translate pipeline.
            category_translations = {c.id: {"name": c.name_ne} for c in categories if c.name_ne}
            item_translations = {}
            for item in items:
                trans: dict[str, str] = {}
                if item.name_ne:
                    trans["name"] = item.name_ne
                if item.description_ne:
                    trans["description"] = item.description_ne
                if trans:
                    item_translations[item.id] = trans
        elif translation_enabled:
            # Only fetch Google-translated strings when the toggle is ON.
            category_translations = await get_translations_for_locale(db, "category", category_ids, locale)
            item_translations = await get_translations_for_locale(db, "menu_item", item_ids, locale)


    category_responses = []
    for category in categories:
        resp = CategoryResponse.model_validate(category)
        ct = category_translations.get(category.id)
        if ct:
            resp.translated_name = ct.get("name")
        category_responses.append(resp)

    item_responses = []
    for item in items:
        resp = MenuItemResponse.model_validate(item)
        it = item_translations.get(item.id)
        if it:
            resp.translated_name = it.get("name")
            resp.translated_description = it.get("description")
        item_responses.append(resp)

    review_filters = [Review.status == ReviewStatus.published]
    if cafe_id is not None:
        review_filters.append(Review.cafe_id == cafe_id)
    else:
        review_filters.append(Review.cafe_id.is_(None))
    rating_row = (
        await db.execute(
            select(func.avg(Review.rating), func.count(Review.id)).where(
                *review_filters
            )
        )
    ).one()
    average_rating = Decimal(str(rating_row[0])).quantize(Decimal("0.1")) if rating_row[0] is not None else None
    # Only expose additional locales to the frontend if translation is enabled.
    exposed_locales = allowed_locales if translation_enabled else [loc for loc in allowed_locales if loc in ("en", "ne")]

    return PublicMenuResponse(
        cafe=CafePublicResponse(
            id=cafe.id if cafe else settings.cafe_id,
            name=public_cafe_name,
            name_ne=settings.cafe_name_ne,
            description=settings.description,
            address=settings.address,
            phone=settings.phone,
            image_url=settings.image_url,
            logo_url=settings.logo_url,
            customer_theme=public_theme,
            plan_tier=cafe.plan_tier if cafe else "trial",
        ) if settings else None,
        table=PublicTableResponse.model_validate(table) if table else None,
        categories=category_responses,
        items=item_responses,
        average_rating=average_rating,
        review_count=int(rating_row[1] or 0),
        enabled_locales=exposed_locales,
    )


def _generate_slug(name: str) -> str:
    """Generate a URL-safe slug from a cafe name."""
    slug = name.strip().lower()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"\s+", "-", slug)
    slug = re.sub(r"-+", "-", slug)
    slug = slug.strip("-")[:50]
    return slug or "cafe"



async def create_cafe_owner_account(
    db: AsyncSession,
    *,
    cafe_name: str,
    owner_name: str,
    owner_email: str,
    owner_password: str,
    owner_phone: str | None,
) -> tuple[Cafe, User, str]:
    errors = validate_password_policy(owner_password, owner_name, owner_email)
    if errors:
        raise HTTPException(
            status_code=422,
            detail={"code": "VALIDATION_ERROR", "message": " ".join(errors)},
        )

    slug = _generate_slug(cafe_name)
    random_suffix = secrets.token_hex(4)
    admin_login_token = f"{slug}-{random_suffix}"
    base_slug = slug
    counter = 1
    while await db.scalar(select(Cafe).where(Cafe.slug == slug)):
        slug = f"{base_slug}-{counter}"
        admin_login_token = f"{slug}-{random_suffix}"
        counter += 1
    brand = CafeBrand(name=cafe_name.strip(), slug=slug)
    db.add(brand)
    await db.flush()

    owner_password_hash = hash_password(owner_password)
    owner = User(
        name=owner_name.strip(),
        email=owner_email,
        password_hash=owner_password_hash,
        role=UserRole.cafe_owner,
        phone=owner_phone,
        is_active=True,
    )
    db.add(owner)
    await db.flush()
    brand.owner_user_id = owner.id

    cafe = Cafe(
        brand_id=brand.id,
        name=cafe_name.strip(),
        slug=slug,
        admin_login_token=admin_login_token,
        is_active=True,
        plan_tier="trial",
        plan_expires_at=trial_expires_at(),
    )
    db.add(cafe)
    await db.flush()
    owner.cafe_id = cafe.id
    await remember_password(db, owner, owner_password_hash)

    settings_row = CafeSettings(
        cafe_id=cafe.id,
        cafe_name=cafe_name.strip(),
        email=owner_email,
        phone=owner_phone,
    )
    db.add(settings_row)
    return cafe, owner, admin_login_token

@router.get("/by-login-token/{token}", response_model=CafeLoginResolveResponse)
@limiter.limit("30/minute")
async def resolve_cafe_by_login_token(
    request: Request,
    token: str,
    db: AsyncSession = Depends(get_db),
) -> CafeLoginResolveResponse:
    cafe = await db.scalar(
        select(Cafe).where(
            Cafe.admin_login_token == token,
            Cafe.is_active.is_(True),
        )
    )
    if not cafe:
        raise HTTPException(
            status_code=404,
            detail={"code": "CAFE_NOT_FOUND", "message": "Invalid cafe login link."},
        )
    settings = await get_cafe_settings(db, cafe.id)

    return CafeLoginResolveResponse(
        cafe_id=cafe.id,
        cafe_name=cafe.name,
        slug=cafe.slug,
        is_active=cafe.is_active,
        logo_url=settings.logo_url if settings else None,
    )


@router.post("/request", status_code=status.HTTP_201_CREATED)
@limiter.limit("20/hour")
async def submit_cafe_request(
    request: Request,
    payload: CafeRequestCreate,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    cafe_request = CafeRequest(
        cafe_name=payload.cafe_name,
        owner_name=payload.owner_name.strip(),
        owner_email=str(payload.owner_email).lower(),
        owner_phone=payload.owner_phone,
        whatsapp_number=payload.whatsapp_number,
        location=payload.location,
        notes=payload.notes,
        table_count=payload.table_count,
        requested_plan_tier=payload.requested_plan_tier,
    )
    db.add(cafe_request)
    await db.flush()
    await write_audit_log(
        db,
        request=request,
        action="cafe.request_submitted",
        status=AuditStatus.success,
        resource_type="cafe_request",
        resource_id=str(cafe_request.id),
    )
    await db.commit()
    await db.refresh(cafe_request)

    review_url = f"{get_public_frontend_origin(settings, request=request)}/super-admin/cafes"
    if settings.platform_admin_email:
        fire_and_forget(
            send_cafe_request_admin_notification(
                to_email=settings.platform_admin_email,
                cafe_name=cafe_request.cafe_name,
                owner_name=cafe_request.owner_name,
                owner_email=cafe_request.owner_email,
                owner_phone=cafe_request.owner_phone,
                whatsapp_number=cafe_request.whatsapp_number,
                location=cafe_request.location,
                notes=cafe_request.notes,
                submitted_at=cafe_request.created_at.isoformat(),
                review_url=review_url,
            )
        )
    fire_and_forget(
        send_cafe_request_acknowledgment(
            to_email=cafe_request.owner_email,
            owner_name=cafe_request.owner_name,
            cafe_name=cafe_request.cafe_name,
        )
    )

    return {"message": "Request submitted. You'll hear from us soon.", "request_id": str(cafe_request.id)}


@router.post("/register", response_model=CafeRegisterResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/hour")
async def register_cafe(
    request: Request,
    payload: CafeRegisterRequest,
    db: AsyncSession = Depends(get_db),
    platform_admin: User = Depends(require_platform_admin),
) -> CafeRegisterResponse:
    normalized_email = str(payload.owner_email).lower()
    existing_user = await db.scalar(
        select(User).where(User.email == normalized_email)
    )
    if existing_user:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "EMAIL_ALREADY_REGISTERED",
                "message": "A user with this email address already exists.",
            },
        )

    cafe, owner, admin_login_token = await create_cafe_owner_account(
        db,
        cafe_name=payload.cafe_name,
        owner_name=payload.owner_name,
        owner_email=normalized_email,
        owner_password=payload.owner_password,
        owner_phone=payload.owner_phone,
    )
    await write_audit_log(
        db,
        request=request,
        action="cafe.registered",
        status=AuditStatus.success,
        actor=platform_admin,
        resource_type="cafe",
        resource_id=str(cafe.id),
    )
    await db.commit()

    return CafeRegisterResponse(
        cafe_id=cafe.id,
        cafe_name=cafe.name,
        slug=cafe.slug,
        admin_login_token=admin_login_token,
        login_url=f"/cafe/{admin_login_token}",
        owner_user_id=owner.id,
        message=f"Cafe registered successfully. Staff login URL is /cafe/{admin_login_token}",
    )


@router.get("/settings/locales")
async def get_locale_settings(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> dict:
    branch_id = user.cafe_id
    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == branch_id))).scalar_one_or_none()
    cafe = await db.get(Cafe, branch_id)
    return {
        "enabled_locales": settings.enabled_locales if settings else ["en", "ne"],
        "allow_translation": cafe.allow_translation if cafe else False,
    }


@router.patch("/settings/locales")
async def update_locale_settings(
    request: Request,
    payload: LocaleSettingsUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> dict:
    branch_id = user.cafe_id
    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == branch_id))).scalar_one_or_none()
    if not settings:
        settings = CafeSettings(cafe_id=branch_id, enabled_locales=payload.enabled_locales)
        db.add(settings)
    else:
        old_locales = set(settings.enabled_locales)
        settings.enabled_locales = payload.enabled_locales
        new_locales = set(payload.enabled_locales) - old_locales - {"en", "ne"}
        if new_locales:
            categories = (await db.execute(select(Category).where(Category.cafe_id == branch_id))).scalars().all()
            items = (await db.execute(select(MenuItem).where(MenuItem.cafe_id == branch_id))).scalars().all()
            for cat in categories:
                background_tasks.add_task(translate_category, db, cat.id, cat.name_en, payload.enabled_locales, cafe_id=branch_id)
            for item in items:
                background_tasks.add_task(translate_menu_item, db, item.id, item.name_en, item.description_en, payload.enabled_locales, cafe_id=branch_id)
    await write_audit_log(db, request=request, action="settings.locales_updated", status=AuditStatus.success, actor=user, resource_type="cafe_settings", resource_id=str(branch_id))
    await db.commit()
    return {"enabled_locales": settings.enabled_locales}


@router.post("/translations/trigger")
async def trigger_bulk_translation(
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_cafe_manager),
) -> dict:
    branch_id = user.cafe_id
    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == branch_id))).scalar_one_or_none()
    locales = settings.enabled_locales if settings else ["en", "ne"]
    categories = (await db.execute(select(Category).where(Category.cafe_id == branch_id))).scalars().all()
    items = (await db.execute(select(MenuItem).where(MenuItem.cafe_id == branch_id))).scalars().all()
    count = 0
    for cat in categories:
        background_tasks.add_task(translate_category, db, cat.id, cat.name_en, locales, cafe_id=branch_id)
        count += 1
    for item in items:
        background_tasks.add_task(translate_menu_item, db, item.id, item.name_en, item.description_en, locales, cafe_id=branch_id)
        count += 1
    await write_audit_log(db, request=request, action="translations.bulk_triggered", status=AuditStatus.success, actor=user, resource_type="cafe_settings", resource_id=str(branch_id))
    await db.commit()
    return {"message": f"Translation triggered for {count} entities", "count": count}