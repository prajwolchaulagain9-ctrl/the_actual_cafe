# Swad Link

Swad Link is a QR-gated cafe ordering and operations platform built with Next.js 14, FastAPI, PostgreSQL, Redis, Socket.io, and Cloudinary.

Use this README for setup, demo deployment, and verification. Use [HOW_IT_WORKS.md](./HOW_IT_WORKS.md) for architecture and endpoint context. Use [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for a quick handoff before coding. Use [userflow.md](./userflow.md) for the current role-by-role product flows.

## Architecture Overview

The platform uses a **QR-gated access model**: customers must scan a physical table QR code to enter the ordering flow. Direct URL access without a valid scan session is blocked by the `AuthLayout` and customer layout guards.

Three role-isolated portals exist with distinct, obfuscated login URLs:

| Portal | Login URL | Who |
|---|---|---|
| Customer | `/auth/login` (requires QR session) | Customers who scanned a table QR |
| Himalayan Admin / Staff | `/himalayan-admin-x8f9a` | Cafe owners, admins, waiters, kitchen staff, cashiers |
| Super Admin | `/suhfaksfndjsafkja` | Platform administrators only |

## Role Hierarchy

### Cafe-level Roles

| Role | DB Value | Can Create | Portal |
|---|---|---|---|
| `CAFE_OWNER` | `cafe_owner` | Admins + all staff types | `/himalayan-admin-x8f9a` -> `/owner/*` |
| `ADMIN` | `admin` | Staff, waiter, kitchen staff (not other admins) | `/himalayan-admin-x8f9a` -> `/admin/*` |
| `STAFF` | `staff` | None | `/himalayan-admin-x8f9a` -> `/staff/*` |
| `WAITER` | `waiter` | None | `/himalayan-admin-x8f9a` -> `/staff/*` |
| `KITCHEN_STAFF` | `kitchen_staff` | None | `/himalayan-admin-x8f9a` -> `/staff/*` |

### Platform-level Roles

| Role | DB Value | Can Create | Portal |
|---|---|---|---|
| `PLATFORM_ADMIN` | `platform_admin` | Anyone (all roles) | `/suhfaksfndjsafkja` -> `/super-admin/*` |

### Customer Role

| Role | DB Value | Access |
|---|---|---|
| `CUSTOMER` | `customer` | `/auth/login` (requires QR scan session) -> `/customer/*` |

## Demo Credentials

All passwords: `demo1234`

```text
Platform Admin:  admin@swadlink.com         -> /suhfaksfndjsafkja
Cafe Owner:      owner@swadlink.com         -> /himalayan-admin-x8f9a
Admin:           system@swadlink.com        -> /himalayan-admin-x8f9a
Waiter:          waiter@swadlink.com        -> /himalayan-admin-x8f9a
Kitchen Staff:   kitchen@swadlink.com       -> /himalayan-admin-x8f9a
Cashier:         cashier@swadlink.com       -> /himalayan-admin-x8f9a
Customer:        customer.riya@swadlink.com -> /auth/login (after QR scan)
```

## Key Frontend Routes

### Public and Customer Entry

| Route | Purpose |
|---|---|
| `/` | Landing page with cafe acquisition, CTA to QR flow, and product overview |
| `/qr-gate` | QR scanner page and blocked access fallback |
| `/qr/[token]` | Resolves table QR token, sets session, redirects to login |
| `/menu` | Public browse entry that redirects into customer menu flow |
| `/menu/browse` | Public browse shell that redirects into the logged-in menu experience |

### Customer Portal (`/customer/*`)

| Route | Purpose |
|---|---|
| `/customer/dashboard` | Customer home with cafe info, order history, loyalty, and entry points |
| `/customer/menu` | Full cafe menu with cart and custom cafe branding |
| `/customer/tables/[tableId]/menu` | Table-specific menu entry after QR scan |
| `/customer/orders` | Customer order history and tracking links |
| `/customer/track/[id]` | Live order tracking, waiter call, and order status updates |
| `/customer/loyalty` | Loyalty points and reward history |
| `/customer/complete-profile` | Profile completion step when required |

### Himalayan Cafe Owner Portal (`/owner/*`)

Accessible only to `CAFE_OWNER` after logging in via `/himalayan-admin-x8f9a`.

| Route | Purpose |
|---|---|
| `/owner/dashboard` | Revenue, orders, payment mix, and traffic charts |
| `/owner/analytics` | Date-ranged reporting with previous-period comparison |
| `/owner/menu` | Menu categories and items management |
| `/owner/tables` | Table management with live QR code display, download, and regeneration |
| `/owner/inventory` | Ingredient inventory, consumption, restock, and export |
| `/owner/customers` | Customer CRM, khata, notes, and spend analytics |
| `/owner/staff` | Staff management: create, role change, deactivate, reset password |
| `/owner/reviews` | Review moderation and replies |
| `/owner/loyalty` | Loyalty rules configuration |
| `/owner/streaks` | Streak milestone configuration |
| `/owner/coupons` | Discount and coupon management |
| `/owner/cafes` | Cafe profile and branding settings |
| `/owner/security` | Account and security actions |

### Himalayan Cafe Admin Portal (`/admin/*`)

Accessible to `ADMIN` and `CAFE_OWNER` after logging in via `/himalayan-admin-x8f9a`.

| Route | Purpose |
|---|---|
| `/admin/dashboard` | Revenue summary and key metrics |
| `/admin/analytics` | Reporting and performance overview |
| `/admin/cafes` | Cafe profile editor |
| `/admin/reviews` | Review moderation |
| `/admin/loyalty` | Loyalty rules configuration |
| `/admin/staff` | Staff management, with admin-limited creation rules |
| `/admin/menu` | Menu management |
| `/admin/inventory` | Inventory operations |
| `/admin/coupons` | Coupon management |
| `/admin/customers` | Customer list and CRM-lite insights |
| `/admin/streaks` | Streak configuration |
| `/admin/tables` | Table operations |
| `/admin/security` | Account and security actions |

### Staff Portal (`/staff/*`)

Accessible to `STAFF`, `WAITER`, `KITCHEN_STAFF`, `ADMIN`, and `CAFE_OWNER` after logging in via `/himalayan-admin-x8f9a`.

| Route | Purpose |
|---|---|
| `/staff/dashboard` | Shift overview and handoff notes |
| `/staff/pos` | Point-of-sale order entry |
| `/staff/orders` | Live order queue management |
| `/staff/kitchen` | Kitchen display system |
| `/staff/cashier` | Cashier workflow |

### Super Admin Portal (`/super-admin/*`)

Accessible only to `PLATFORM_ADMIN` after logging in via `/suhfaksfndjsafkja`.

| Route | Purpose |
|---|---|
| `/super-admin/dashboard` | Platform-wide overview |
| `/super-admin/cafes` | Cafe management |
| `/super-admin/cafes/[id]` | Cafe detail and control page |
| `/super-admin/users` | Platform user management |
| `/super-admin/analytics` | Cross-cafe analytics |
| `/super-admin/activity` | Platform audit log |
| `/super-admin/subscriptions` | Platform subscription management |

## Backend API Summary

Core auth:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/register-customer`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

Cafe and menu:

- `GET/PUT /api/v1/cafe/profile`
- `GET /api/v1/cafe/public-menu` (optional `table_id`)
- `GET/POST/PUT/DELETE /api/v1/menu/categories`
- `GET/POST/PUT/DELETE /api/v1/menu/items`

QR, tables, orders:

- `GET /api/v1/qr/{qr_token}`
- `GET/POST/PUT /api/v1/tables`
- `POST /api/v1/tables/{table_id}/regenerate-qr`
- `POST /api/v1/orders`
- `GET /api/v1/orders/me`
- `GET/PATCH/PUT /api/v1/orders`
- `PATCH /api/v1/orders/{order_id}/pay`
- `POST /api/v1/orders/{order_id}/cancel`

Loyalty and reviews:

- `GET/PATCH /api/v1/loyalty/rules`
- `GET /api/v1/loyalty/me`
- `POST /api/v1/loyalty/redeem-preview`
- `GET/POST /api/v1/reviews`
- `PATCH /api/v1/reviews/{id}/moderation`
- `POST /api/v1/reviews/{id}/reply`

Staff management:

- `GET /api/v1/staff`
- `POST /api/v1/staff`
- `PUT /api/v1/staff/{id}`
- `PATCH /api/v1/staff/{id}/deactivate`
- `PATCH /api/v1/staff/{id}/unlock`
- `POST /api/v1/staff/{id}/reset-password`
- `GET /api/v1/staff/shift-summary`
- `POST /api/v1/staff/handoff-notes`

Customers and reports:

- `GET/POST /api/v1/customers`
- `GET /api/v1/customers/{id}/crm`
- `PATCH /api/v1/customers/{id}/note`
- `POST /api/v1/customers/{id}/charge`
- `POST /api/v1/customers/{id}/payment`
- `GET/POST/PUT/PATCH /api/v1/inventory`
- `GET /api/v1/inventory/export`
- `GET /api/v1/reports/summary`
- `GET /api/v1/reports/platform-summary`
- `GET /api/v1/reports/payments`
- `GET /api/v1/reports/items`
- `GET /api/v1/reports/staff`
- `GET /api/v1/reports/hourly-heatmap`
- `GET /api/v1/audit-logs`

Backend base:

- FastAPI API root: `/api/v1`
- Health check: `/health`
- WebSocket: `/socket.io`

## Important Implementation Files

Backend:

- `backend/app/models/domain.py` - SQLAlchemy models and enums
- `backend/app/core/security.py` - JWT cookies, CSRF, and role guards
- `backend/app/api/v1/staff.py` - Role-aware staff CRUD
- `backend/app/api/v1/auth.py` - Login, register, refresh, logout, Google OAuth
- `backend/app/services/loyalty.py` - Loyalty earn, preview, redeem, reversal
- `backend/seed.py` - Idempotent demo seed

Frontend:

- `frontend/middleware.ts` - JWT role-based routing
- `frontend/app/auth/layout.tsx` - QR session guard
- `frontend/app/suhfaksfndjsafkja/page.tsx` - Obfuscated Super Admin login entry
- `frontend/app/himalayan-admin-x8f9a/page.tsx` - Obfuscated cafe staff login entry
- `frontend/app/owner/layout.tsx` - Owner portal layout
- `frontend/app/admin/layout.tsx` - Admin portal layout
- `frontend/app/staff/layout.tsx` - Staff portal layout with WebSocket alerts
- `frontend/app/super-admin/layout.tsx` - Super Admin layout
- `frontend/app/owner/tables/page.tsx` - QR code display, download, and regeneration
- `frontend/app/owner/staff/page.tsx` - Staff management UI
- `frontend/app/admin/staff/page.tsx` - Staff management UI with admin limits
- `frontend/app/owner/customers/page.tsx` - Customer CRM and analytics
- `frontend/components/StaffManagement.tsx` - Shared staff management component
- `frontend/lib/services/*.ts` - Typed API clients
- `frontend/lib/qrSession.ts` - QR session helpers
- `frontend/lib/api.ts` - Axios client with CSRF and refresh retry
- `frontend/store/authStore.ts`, `frontend/store/cartStore.ts` - Zustand client state

## Required Secrets

Create `.env` from `.env.example` at the repo root and backend as needed.

Backend:

```env
DATABASE_URL=postgresql+asyncpg://...
REDIS_URL=redis://...
JWT_SECRET_KEY=64-plus-random-characters
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7
ENCRYPTION_KEY=fernet-key
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
ALLOWED_ORIGINS=http://localhost:3000,https://your-vercel-domain
ENVIRONMENT=development
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback
FRONTEND_AUTH_REDIRECT_URL=http://localhost:3000/auth/oauth/callback
```

Frontend:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:8000
JWT_SECRET_KEY=same-value-as-backend-for-next-middleware
```

Generate a Fernet key:

```powershell
cd D:\actual_product\cafepro-nepal\backend
.\venv\Scripts\python.exe -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

## Local Setup

Docker:

```powershell
cd D:\actual_product\cafepro-nepal
docker compose up --build
```

Backend manually:

```powershell
cd D:\actual_product\cafepro-nepal\backend
py -3.11 -m venv venv
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m alembic upgrade head
.\venv\Scripts\python.exe seed.py
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Frontend manually:

```powershell
cd D:\actual_product\cafepro-nepal\frontend
npm install
npm run dev
```

Open:

- Frontend: `http://localhost:3000`
- Backend health: `http://localhost:8000/health`

## Verification Commands

Backend:

```powershell
cd D:\actual_product\cafepro-nepal\backend
pytest tests/test_contract_flows.py tests/test_reports_controller.py tests/test_platform_controller.py tests/test_seed_regression.py tests/test_cleanup_invariants.py
```

Frontend:

```powershell
cd D:\actual_product\cafepro-nepal\frontend
npm run typecheck
npm run build
npm run perf:check
```

If Next prints webpack cache restore warnings, clear stale cache:

```powershell
Remove-Item -LiteralPath .next\cache -Recurse -Force
```

## Production Checklist

- Set `ENVIRONMENT=production`.
- Use HTTPS-only frontend/backend URLs.
- Set exact `ALLOWED_ORIGINS`; do not use wildcards.
- Keep `JWT_SECRET_KEY` identical for backend and frontend middleware.
- Generate and store `ENCRYPTION_KEY`; do not rotate it without decrypting/re-encrypting sensitive settings.
- Run Alembic migrations before exposing the app.
- Seed or create the first platform admin securely.
- Configure Cloudinary signed uploads with the API secret only on the backend.
- Verify cookies are `Secure` and `httpOnly` where intended.
- Verify `/super-admin/*` is blocked for all non-`PLATFORM_ADMIN` roles.
- Verify `/himalayan-admin-x8f9a` rejects customers and `PLATFORM_ADMIN` attempting staff login.
- Verify `/auth/login` redirects to `/qr-gate` when no scan session cookie exists.
- Verify QR code images display and download correctly on `/owner/tables`.
- Verify staff creation role restrictions: ADMIN cannot promote to ADMIN; only OWNER can.

## Known Follow-Up Work

- End-to-end tests with seeded database.
- Receipt/PDF export.
- End-of-day close-out workflow.
- Super Admin: build out any remaining management pages that are still placeholders.
- Add future cafes by generating new unique login URLs following the `/himalayan-admin-x8f9a` pattern.
