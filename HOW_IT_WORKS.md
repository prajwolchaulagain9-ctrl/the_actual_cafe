# How Swad-Sync Works

This document is the implementation map for future coding work. It describes the current architecture, role rules, endpoint contracts, and the files most likely to matter.

## High-Level Architecture

Swad-Sync is a multi-cafe platform with one backend API and one Next.js frontend.

- Frontend: Next.js 14 App Router in `frontend/`
- Backend: FastAPI in `backend/app/`
- Database: PostgreSQL through async SQLAlchemy
- Migrations: Alembic in `backend/alembic/versions/`
- Auth/session: cookie JWT, refresh rotation in Redis, CSRF header for state-changing requests
- Realtime: Socket.io under `/socket.io`
- Images: Cloudinary signed uploads

## Roles

The canonical backend enum is `UserRole` in `backend/app/models/domain.py`.

- `platform_admin`: platform-wide admin. Can manage all cafes, users, loyalty rules, QR/table links, reviews, reports, and audit logs.
- `cafe_owner`: owner/manager for one assigned `cafe_id`. Can manage cafe-scoped resources.
- `staff`: assigned to one `cafe_id`. Can operate POS, kitchen, tables, orders, customers, inventory, and reports for that cafe.
- `customer`: authenticated ordering/rewards/reviews user.
- `admin`: legacy alias retained for old seeded data and compatibility; treated as platform admin in security helpers.

Frontend role normalization:

- `frontend/middleware.ts` reads the signed `access_token` cookie.
- `/admin/*` allows `ADMIN` and `PLATFORM_ADMIN`.
- `/owner/*` allows `CAFE_OWNER`.
- `/staff/*` allows `STAFF`, `ADMIN`, `PLATFORM_ADMIN`, and `CAFE_OWNER`.
- Customers use `/customer/*`; public QR/customer browsing is allowed without auth.

Backend role helpers:

- `get_current_user()`: required auth and CSRF validation for state changes.
- `get_optional_current_user()`: public reads with optional auth context.
- `require_platform_admin()`: `admin` or `platform_admin`.
- `require_cafe_manager()`: platform admin or cafe owner.
- `require_staff()`: platform admin, cafe owner, or staff.
- `require_customer()`: customer only.
- `ensure_user_can_access_cafe(user, cafe_id)`: core scoping guard.

## Cafe Scoping

The app is multi-cafe. Most operational tables have `cafe_id`:

- `users`
- `categories`
- `menu_items`
- `tables`
- `orders`
- `customers`
- `inventory`
- `cafe_settings`
- `discounts`
- `audit_logs`
- `loyalty_ledger`
- `reviews`

Shared helpers live in `backend/app/core/cafe_scope.py`:

- `slugify(value)`
- `first_active_cafe(db)`
- `get_default_cafe_id(db)`
- `resolve_cafe_for_user(db, user, requested_cafe_id)`
- `ensure_cafe_exists(db, cafe_id)`

Legacy/public calls can fall back to the first active cafe. Authenticated owner/staff calls are constrained to `user.cafe_id`.

## Database And Migrations

Models:

- `backend/app/models/domain.py`

Migrations:

- `20260602_0001_initial_schema.py`: original single-cafe schema.
- `20260609_0002_multi_cafe_loyalty_reviews.py`: cafes, new role enum values, cafe scoping, customer links, guest sessions, loyalty tables, review tables, settings changes.

Important model groups:

- Identity: `User`, `PasswordHistory`
- Cafe workspace: `Cafe`, `CafeSettings`, `Table`
- Menu: `Category`, `MenuItem`, `MenuItemInventory`
- Ordering: `Order`, `OrderItem`, `Kot`
- Customers/accounting: `Customer`, `KhataTransaction`
- Loyalty: `LoyaltyRule`, `LoyaltyLedger`, `RewardRedemption`
- Reviews: `Review`
- Admin/security: `Discount`, `Inventory`, `AuditLog`

## Authentication Flow

Login:

1. `POST /api/v1/auth/login`
2. Backend verifies password, account lockout, active status.
3. Backend sets cookies:
   - `access_token`: httpOnly, short-lived
   - `refresh_token`: httpOnly, path `/api/v1/auth`
   - `csrf_token`: readable by JS
4. Frontend Axios sends `X-CSRF-Token` from `csrf_token` for state-changing requests.

Customer registration:

- `POST /api/v1/auth/register-customer`
- Creates `User(role=customer)`.
- Sets auth cookies immediately.

Google OAuth:

1. Frontend links to `/api/v1/auth/google/start`.
2. Backend stores an OAuth state in Redis and redirects to Google.
3. Google returns to `/api/v1/auth/google/callback`.
4. Backend creates or finds a customer, creates app tokens, stores a short-lived Redis ticket, and redirects to `FRONTEND_AUTH_REDIRECT_URL?ticket=...`.
5. Frontend `/auth/oauth/callback` exchanges the ticket through `POST /api/v1/auth/oauth/complete`.
6. The exchange sets auth cookies on the frontend/API proxy domain, then the frontend loads `/auth/me`.

This handoff is important when the deployed frontend serves `/api/v1` through a same-origin rewrite while Google redirects to a separate backend host.

Refresh:

- `POST /api/v1/auth/refresh`
- Refresh token hashes are stored in Redis as `refresh:{user_id}:{jti}`.
- Old refresh token is deleted on rotation.
- Replay invalidates all refresh sessions for the user.

Account lockout:

- 5 consecutive failures: 15-minute lock.
- 10 failures in 24 hours: permanent/admin unlock.
- Failures use generic login message.

## Order Flow

Core route:

- `POST /api/v1/orders`

Customer-owned reads:

- `GET /api/v1/orders/me`
- `GET /api/v1/orders/me/{order_id}`

Staff/admin reads and operations:

- `GET /api/v1/orders`
- `GET /api/v1/orders/{order_id}`
- `PUT /api/v1/orders/{order_id}`
- `PATCH /api/v1/orders/{order_id}/status`
- `PATCH /api/v1/orders/{order_id}/pay`
- `POST /api/v1/orders/{order_id}/cancel`

Order creation accepts:

- `cafe_id`
- `table_id`
- `qr_token`
- `guest_session_id`
- `redeem_points`
- `items`
- notes/order type fields

Rules:

- Staff/owner/platform-admin orders are allowed for their cafe.
- Logged-in customer orders attach `customer_user_id`.
- Non-QR unauthenticated orders are rejected with `LOGIN_REQUIRED`.
- QR guest orders are allowed only with a valid `qr_token`.
- `guest_session_id` is accepted only in QR context.
- QR order spam is rate-limited per IP/table token.
- Menu items must belong to the order cafe and be available.
- `/orders/me` only returns orders where `customer_user_id` matches the signed-in customer.
- `/orders/me/{order_id}` uses the same ownership check and returns 403 for another customer's order.

Money:

```text
subtotal = sum(order_items)
vat_amount = subtotal * 0.13
grand_total = subtotal + vat_amount - discount_amount
```

Loyalty redemption can add:

- `loyalty_discount_amount`
- `loyalty_points_redeemed`

Payment:

- `PATCH /api/v1/orders/{order_id}/pay`
- Sets bill number, payment method/status, billed status/time.
- If paid and eligible, awards loyalty points.

Cancelled orders:

- Do not earn points.
- Reverse applied redemption points where needed.

Customer frontend order flow:

- `frontend/app/customer/orders/page.tsx` lists the signed-in customer's order history.
- `frontend/app/menu/track/[id]/page.tsx` loads `GET /orders/me/{id}` for live customer tracking when possible.
- `frontend/store/cartStore.ts` stores `lastOrderId` for latest-order shortcuts.
- `frontend/components/customer/CustomerAccountNav.tsx` exposes dashboard, cafe selection, order history, latest tracking, and logout links.

## Loyalty

Business logic lives in `backend/app/services/loyalty.py`.

Tables:

- `loyalty_rules`: platform-funded earning/redemption configuration.
- `loyalty_ledger`: point transactions.
- `reward_redemptions`: redemption records attached to orders.

Endpoints:

- `GET /api/v1/loyalty/rules`: platform admin reads active/default rule.
- `PATCH /api/v1/loyalty/rules`: platform admin updates rule.
- `GET /api/v1/loyalty/me`: authenticated user balance and recent ledger.
- `POST /api/v1/loyalty/redeem-preview`: authenticated user preview for checkout.

Rule fields:

- `earn_rate`: points per NPR spent.
- `redeem_rate`: NPR discount per point.
- `minimum_points`: minimum balance to redeem.
- `max_discount_amount`: absolute cap.
- `max_discount_percent`: percentage cap.
- `points_expire_days`: optional expiry.
- `is_active`.

Eligibility:

- Only logged-in customers earn.
- Guest QR orders never earn.
- Cancelled/unpaid orders never earn.
- Points are awarded on paid orders only.

## Reviews

Model:

- `Review` in `backend/app/models/domain.py`

Endpoints:

- `GET /api/v1/reviews`: public reads published reviews; authenticated platform admin can see all unless filtered.
- `POST /api/v1/reviews`: customer-only review submission.
- `PATCH /api/v1/reviews/{id}/moderation`: platform admin moderation.
- `POST /api/v1/reviews/{id}/reply`: platform admin/cafe owner/staff reply scoped to cafe.

Rules:

- Only logged-in customers can submit.
- If `order_id` is present, the customer must own that order.
- Public menu pages show published reviews.
- Owner/staff replies are cafe-scoped.

## QR Flow

Table QR tokens are stored in `tables.qr_token`.

API:

- `GET /api/v1/qr/{qr_token}`
- `POST /api/v1/tables/{table_id}/regenerate-qr`

Frontend:

- `/qr/[token]` calls `resolveQr()`.
- The result includes `cafe`, `table`, `qr_token`, and canonical `customer_url`.
- Browser stores QR context in session storage and redirects to:

```text
/customer/cafes/{cafeId}/tables/{tableId}/menu?qr={qrToken}
```

Guest behavior:

- QR guests see the warning that skipping login earns no loyalty points.
- They must check the continue-as-guest confirmation before placing the order.

## Frontend State And Services

Typed API clients:

- `frontend/lib/services/authService.ts`
- `frontend/lib/services/cafeService.ts`
- `frontend/lib/services/menuService.ts`
- `frontend/lib/services/orderService.ts`
- `frontend/lib/services/qrService.ts`
- `frontend/lib/services/loyaltyService.ts`
- `frontend/lib/services/reviewService.ts`
- `frontend/lib/services/tableService.ts`

State:

- `frontend/store/authStore.ts`: current user and role.
- `frontend/store/cartStore.ts`: cart items plus `cafeId`, `tableId`, `qrToken`.
- `frontend/lib/customerSession.ts`: QR context and guest session ID in `sessionStorage`.

Shared customer experience:

- `frontend/components/customer/CustomerMenuExperience.tsx`
- Loads public menu, reviews, optional auth/loyalty.
- Handles add/remove cart, QR guest warning, loyalty preview, order creation, and review submission.

## Admin And Owner UI

Admin layout:

- `frontend/app/admin/layout.tsx`

Admin pages:

- `dashboard`: platform/system dashboard with cafe revenue, total orders, active cafes, customer traffic, reviews, and per-cafe revenue table.
- `cafes`: create/list cafe workspaces with Cloudinary-backed cafe image upload.

Owner layout:

- `frontend/app/owner/layout.tsx`

Owner pages:

- `dashboard`: cafe-scoped revenue, orders, average order value, hourly traffic, payment mix, and item revenue.
- `menu`: categories/items CRUD and Cloudinary image upload.
- `tables`: list/create tables, copy QR URL, regenerate token.
- `reviews`: cafe-scoped reviews and replies.
- `loyalty`: loyalty rule tooling through the existing service flow.
- `inventory`: currently a placeholder/sample table.

Image upload:

- Menu item images and cafe images use signed Cloudinary uploads.
- The cafe form uses upload as the single source of truth and does not expose a second manual URL field for the same image.

## Backend Router Map

Routers are registered in `backend/app/main.py`.

- `auth.py`
- `cafes.py`
- `menu.py`
- `tables.py`
- `orders.py`
- `qr.py`
- `loyalty.py`
- `reviews.py`
- `kot.py`
- `customers.py`
- `staff.py`
- `settings.py`
- `reports.py`
- `inventory.py`
- `audit_logs.py`

## Verification

Backend syntax/import/mapping:

```powershell
cd D:\actual_product\cafepro-nepal\backend
.\venv\Scripts\python.exe -B -c "import ast, pathlib; files=list(pathlib.Path('app').rglob('*.py')); [ast.parse(p.read_text(encoding='utf-8'), filename=str(p)) for p in files]; print('parsed', len(files))"
.\venv\Scripts\python.exe -B -c "from sqlalchemy.orm import configure_mappers; from app.models.domain import Base; configure_mappers(); print('mappers ok', len(Base.metadata.tables)); from app.main import app; print('routes', len(app.routes))"
```

Frontend:

```powershell
cd D:\actual_product\cafepro-nepal\frontend
npm run typecheck
npm run build
```

Known Windows/Next warning:

- Webpack cache restore warnings like `No deserializer registered...` are stale `.next/cache` warnings if the build continues to lint/typecheck.
- Clear with `Remove-Item -LiteralPath .next\cache -Recurse -Force`.

## Current Gaps

- No E2E tests yet.
- QR code image download is not fully implemented; current UI copies `/qr/{token}` URLs.
- Inventory page is still mostly placeholder UI.
- Receipt/PDF export and close-out workflows are not implemented.
- Reports are backend-supported but frontend charts are still basic/static in places.
