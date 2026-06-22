# SwadSync

SwadSync is a single-cafe QR-gated ordering and operations platform built with Next.js 14, FastAPI, PostgreSQL, Redis, Socket.io, and Cloudinary.

Use this README for setup, demo deployment, and verification. Use [HOW_IT_WORKS.md](./HOW_IT_WORKS.md) for architecture and endpoint context. Use [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for a quick handoff before coding.

## Architecture Overview

The platform uses a **QR-gated access model**: customers must scan a physical table QR code to enter any ordering flow. Direct URL access without a valid scan session is blocked by the `AuthLayout` middleware.

Three completely separate, role-isolated portals exist with distinct, obfuscated login URLs:

| Portal | Login URL | Who |
|---|---|---|
| Customer | `/auth/login` (requires QR session) | Customers who scanned a table QR |
| Himalayan Admin / Staff | `/himalayan-admin-x8f9a` | Cafe owners, admins, waiters, kitchen staff |
| Super Admin | `/suhfaksfndjsafkja` | Platform administrators only |

---

## Role Hierarchy

### Cafe-level Roles

| Role | DB Value | Can Create | Portal |
|---|---|---|---|
| `CAFE_OWNER` | `cafe_owner` | Admins + all staff types | `/himalayan-admin-x8f9a` â†’ `/owner/*` |
| `ADMIN` | `admin` | Staff, Waiter, Kitchen Staff (not other Admins) | `/himalayan-admin-x8f9a` â†’ `/admin/*` |
| `STAFF` | `staff` | â€” | `/himalayan-admin-x8f9a` â†’ `/staff/*` |
| `WAITER` | `waiter` | â€” | `/himalayan-admin-x8f9a` â†’ `/staff/*` |
| `KITCHEN_STAFF` | `kitchen_staff` | â€” | `/himalayan-admin-x8f9a` â†’ `/staff/*` |

### Platform-level Roles

| Role | DB Value | Can Create | Portal |
|---|---|---|---|
| `PLATFORM_ADMIN` | `platform_admin` | Anyone (all roles) | `/suhfaksfndjsafkja` â†’ `/super-admin/*` |

### Customer Role

| Role | DB Value | Access |
|---|---|---|
| `CUSTOMER` | `customer` | `/auth/login` (requires QR scan session) â†’ `/customer/*` |

---

## Demo Credentials

All passwords: `demo1234`

```text
Platform Admin:  admin@swad-sync.com           â†’ /suhfaksfndjsafkja
Cafe Owner:      owner@swad-sync.com            â†’ /himalayan-admin-x8f9a
Admin:           system@swad-sync.com           â†’ /himalayan-admin-x8f9a
Waiter:          waiter@swad-sync.com           â†’ /himalayan-admin-x8f9a
Kitchen Staff:   kitchen@swad-sync.com          â†’ /himalayan-admin-x8f9a
Customer:        customer.riya@swad-sync.com    â†’ /auth/login (after QR scan)
```

---

## Key Frontend Routes

### Customer Portal (QR-gated â€” requires `swadsync_scan_session` cookie)

| Route | Purpose |
|---|---|
| `/` | Landing page with "I'm at a CafÃ©" entry button |
| `/qr-gate` | QR scanner page â€” camera-based scan or blocked access message |
| `/qr/[token]` | Resolves table QR token, sets session, redirects to login |
| `/auth/login` | Customer login / register (blocked without QR session) |
| `/auth/register` | Customer registration |
| `/customer/dashboard` | Customer home â€” cafe info, order history, loyalty points |
| `/customer/menu` | Full cafe menu with cart |
| `/menu/cart` | Cart review before placing order |
| `/menu/track/[id]` | Live order tracking screen |

### Himalayan Cafe â€” Owner Portal (`/owner/*`)

Accessible only to `CAFE_OWNER` after logging in via `/himalayan-admin-x8f9a`.

| Route | Purpose |
|---|---|
| `/owner/dashboard` | Revenue, orders, payment mix, traffic charts |
| `/owner/menu` | Menu categories and items management |
| `/owner/tables` | Table management with **live QR code display + download** |
| `/owner/coupons` | Discount/coupon management |
| `/owner/streaks` | Streak milestone configuration |
| `/owner/reviews` | Review moderation and replies |
| `/owner/inventory` | Ingredient inventory tracking |
| `/owner/customers` | Customer directory and analytics (visits, spend, khata) |
| `/owner/staff` | Staff management: create, role change, deactivate, reset password |

### Himalayan Cafe â€” Admin Portal (`/admin/*`)

Accessible to `ADMIN` and `CAFE_OWNER` after logging in via `/himalayan-admin-x8f9a`.

| Route | Purpose |
|---|---|
| `/admin/dashboard` | Revenue summary and key metrics |
| `/admin/cafes` | Cafe profile editor |
| `/admin/reviews` | Review moderation |
| `/admin/loyalty` | Loyalty rules configuration |
| `/admin/staff` | Staff management (cannot create other Admins) |

### Staff Portal (`/staff/*`)

Accessible to `STAFF`, `WAITER`, `KITCHEN_STAFF`, `ADMIN`, `CAFE_OWNER` after logging in via `/himalayan-admin-x8f9a`.

| Route | Purpose |
|---|---|
| `/staff/dashboard` | Staff shift overview |
| `/staff/pos` | Point-of-sale order entry |
| `/staff/orders` | Live order queue management |
| `/staff/kitchen` | Kitchen order display system (KDS) |

### Super Admin Portal (`/super-admin/*`)

Accessible only to `PLATFORM_ADMIN` after logging in via `/suhfaksfndjsafkja`.

| Route | Purpose |
|---|---|
| `/super-admin/dashboard` | Platform-wide overview |
| `/super-admin/cafes` | Multi-cafe management (future) |
| `/super-admin/users` | Platform user management (future) |
| `/super-admin/analytics` | Cross-cafe analytics (future) |

---

## Backend API Summary

Core auth:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/register-customer`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET  /api/v1/auth/me`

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

Staff management (role-restricted):

- `GET /api/v1/staff` â€” list staff
- `POST /api/v1/staff` â€” create (OWNER can create ADMIN; ADMIN cannot create ADMIN)
- `PUT /api/v1/staff/{id}` â€” update role/details
- `PATCH /api/v1/staff/{id}/deactivate` â€” deactivate account
- `PATCH /api/v1/staff/{id}/unlock` â€” unlock locked account
- `POST /api/v1/staff/{id}/reset-password` â€” generate setup link

Customers and reports:

- `GET/POST /api/v1/customers`
- `GET/POST/PUT/PATCH /api/v1/inventory`
- `GET/PUT /api/v1/settings`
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

---

## Important Implementation Files

Backend:

- `backend/app/models/domain.py` â€” SQLAlchemy models and enums (UserRole, TableStatus, etc.)
- `backend/app/core/security.py` â€” JWT cookies, CSRF, role guards (`require_cafe_manager`, `require_cafe_owner`, etc.)
- `backend/app/api/v1/staff.py` â€” Role-aware staff CRUD with Owner > Admin > Staff hierarchy
- `backend/app/api/v1/auth.py` â€” Login, register, refresh, logout, Google OAuth
- `backend/app/services/loyalty.py` â€” Loyalty earn, preview, redeem, reversal
- `backend/seed.py` â€” Idempotent demo seed (cafe profile, users, menus, tables, orders, customers, reviews, inventory, loyalty)

Frontend:

- `frontend/middleware.ts` â€” JWT role-based routing (blocks wrong roles per portal)
- `frontend/app/auth/layout.tsx` â€” QR session guard (redirects to `/qr-gate` without scan session)
- `frontend/app/suhfaksfndjsafkja/page.tsx` â€” Obfuscated Super Admin login entry
- `frontend/app/himalayan-admin-x8f9a/page.tsx` â€” Obfuscated cafe staff login entry
- `frontend/app/owner/layout.tsx` â€” Owner portal layout with mobile drawer
- `frontend/app/admin/layout.tsx` â€” Admin portal layout with mobile drawer
- `frontend/app/staff/layout.tsx` â€” Staff portal layout with mobile drawer + WebSocket alerts
- `frontend/app/super-admin/layout.tsx` â€” Super Admin layout with mobile drawer
- `frontend/app/owner/tables/page.tsx` â€” QR code display, download, and regeneration
- `frontend/app/owner/staff/page.tsx` â€” Staff management UI (Owner view: all roles)
- `frontend/app/admin/staff/page.tsx` â€” Staff management UI (Admin view: staff-only creation)
- `frontend/app/owner/customers/page.tsx` â€” Customer analytics dashboard
- `frontend/components/StaffManagement.tsx` â€” Shared staff management component
- `frontend/lib/services/*.ts` â€” Typed API clients (auth, staff, customers, loyalty, qr, etc.)
- `frontend/lib/qrSession.ts` â€” QR session read/write helpers
- `frontend/lib/api.ts` â€” Axios client with CSRF header and refresh retry
- `frontend/store/authStore.ts`, `frontend/store/cartStore.ts` â€” Zustand client state

---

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

---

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

The demo seed is idempotent for core cafe/users/menu rows and creates realistic activity for dashboards. To reset, drop & recreate the DB schema, run `alembic upgrade head`, then `python seed.py`.

Frontend manually:

```powershell
cd D:\actual_product\cafepro-nepal\frontend
npm install
npm run dev
```

Open:

- Frontend: `http://localhost:3000`
- Backend health: `http://localhost:8000/health`

---

## Verification Commands

Backend:

```powershell
cd D:\actual_product\cafepro-nepal\backend
.\venv\Scripts\python.exe -B -c "import ast, pathlib; files=list(pathlib.Path('app').rglob('*.py')); [ast.parse(p.read_text(encoding='utf-8'), filename=str(p)) for p in files]; print('parsed', len(files))"
.\venv\Scripts\python.exe -B -c "from sqlalchemy.orm import configure_mappers; from app.models.domain import Base; configure_mappers(); print('mappers ok', len(Base.metadata.tables)); from app.main import app; print('routes', len(app.routes))"
.\venv\Scripts\python.exe -m alembic upgrade head
```

Frontend:

```powershell
cd D:\actual_product\cafepro-nepal\frontend
npm run typecheck
npm run build
```

If Next prints webpack cache restore warnings, clear stale cache:

```powershell
Remove-Item -LiteralPath .next\cache -Recurse -Force
```

---

## Production Checklist

- Set `ENVIRONMENT=production`.
- Use HTTPS-only frontend/backend URLs.
- Set exact `ALLOWED_ORIGINS`; do not use wildcards.
- Keep `JWT_SECRET_KEY` identical for backend and frontend middleware.
- Generate and store `ENCRYPTION_KEY`; do not rotate it without decrypting/re-encrypting sensitive settings.
- Run Alembic migrations before exposing the app.
- Seed or create the first platform admin securely.
- Configure Cloudinary signed uploads with the API secret only on backend.
- Verify cookies are `Secure`, `httpOnly` where intended, and production-compatible.
- Verify `/super-admin/*` is blocked for all non-`PLATFORM_ADMIN` roles.
- Verify `/himalayan-admin-x8f9a` rejects customers and `PLATFORM_ADMIN` attempting staff login.
- Verify `/auth/login` redirects to `/qr-gate` when no scan session cookie exists.
- Verify QR code images display and download correctly on `/owner/tables`.
- Verify staff creation role restrictions: ADMIN cannot promote to ADMIN; only OWNER can.

---

## Known Follow-Up Work

- End-to-end tests with seeded database.
- Receipt/PDF export.
- End-of-day close-out workflow.
- More complete report date filters and named item joins in item-revenue reports.
- Super Admin: build out actual cafes, users, and analytics pages (currently placeholder).
- Add future cafes by generating new unique login URLs following the `/himalayan-admin-x8f9a` pattern.

