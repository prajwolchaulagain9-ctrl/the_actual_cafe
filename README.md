# SwadSync

SwadSync is a multi-cafe ordering and operations platform built with Next.js 14, FastAPI, PostgreSQL, Redis, Socket.io, and Cloudinary.

Use this README for setup, demo deployment, and verification. Use [HOW_IT_WORKS.md](./HOW_IT_WORKS.md) for architecture and endpoint context. Use [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for a quick handoff before coding.

## Demo Deployment

```powershell
cd D:\actual_product\cafepro-nepal
docker compose up --build
```

Then seed the demo database:

```powershell
cd D:\actual_product\cafepro-nepal\backend
.\venv\Scripts\python.exe seed.py
```

Demo logins:

```text
platform admin: admin@swad-sync.com / demo1234
system admin:   system@swad-sync.com / demo1234
owner:          owner.himalayan@swad-sync.com / demo1234
owner:          owner.patan@swad-sync.com / demo1234
owner:          owner.pokhara@swad-sync.com / demo1234
waiter:         staff.himalayan@swad-sync.com / demo1234
kitchen staff:   barista.himalayan@swad-sync.com / demo1234
customer:       customer.riya@swad-sync.com / demo1234
```

Manual startup:

```powershell
cd D:\actual_product\cafepro-nepal\backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

```powershell
cd D:\actual_product\cafepro-nepal\frontend
npm run dev
```

## Current Product Shape

- Platform admin: manages cafes, users, loyalty rules, QR/table links, reviews, and platform-wide data in the system admin portal.
- Cafe owner: manages the assigned cafe workspace, menu, tables/QR, reviews, customers, inventory, and reports in the owner portal.
- Staff: uses POS, kitchen, orders, and cafe-scoped operational tools.
- Customer: signs in, chooses a cafe/table, orders, tracks live orders, views order history, earns platform-funded loyalty points, and submits reviews.
- QR guest: can order only from a valid table QR link after accepting the warning that guest orders earn no points.

## Key Routes

Frontend:

- `/`: entry hub for customer ordering and admin/staff login
- `/customer`: cafe selection
- `/customer/dashboard`: customer home with cafe browsing, order history, latest tracking, loyalty/review entry points, and logout navigation
- `/customer/orders`: authenticated customer order history
- `/qr/[token]`: resolves a table QR token and redirects to the table-aware customer menu
- `/customer/cafes/[cafeId]/menu`: customer cafe menu
- `/customer/cafes/[cafeId]/tables/[tableId]/menu?qr=...`: table-aware QR menu
- `/menu/track/[id]`: customer-facing order tracking screen
- `/auth/login`: shared login for platform admin, cafe owner, staff, and customers
- `/admin/dashboard`: system admin dashboard with platform-wide cafe revenue and traffic
- `/admin/cafes`: cafe management
- `/owner/dashboard`: cafe-owner business dashboard with cafe-scoped revenue, orders, payment mix, and traffic
- `/owner/menu`, `/owner/tables`, `/owner/reviews`, `/owner/loyalty`, `/owner/inventory`: owner cafe operations
- `/staff`, `/staff/pos`, `/staff/kitchen`, `/staff/orders`: staff workflows

Backend:

- FastAPI API: `/api/v1`
- Health: `/health`
- Socket.io: `/socket.io`

## Backend API Summary

Core auth:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/register-customer`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

Multi-cafe and menu:

- `GET /api/v1/cafes`
- `POST /api/v1/cafes`
- `PATCH /api/v1/cafes/{id}`
- `GET /api/v1/cafes/{id}/public-menu`
- `GET/POST/PUT/DELETE /api/v1/menu/categories`
- `GET/POST/PUT/DELETE /api/v1/menu/items`

QR, tables, orders:

- `GET /api/v1/qr/{qr_token}`
- `GET/POST/PUT /api/v1/tables`
- `POST /api/v1/tables/{table_id}/regenerate-qr`
- `POST /api/v1/orders`
- `GET /api/v1/orders/me`
- `GET /api/v1/orders/me/{order_id}`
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

Admin/staff support:

- `GET/POST/PUT /api/v1/staff`
- `GET/POST /api/v1/customers`
- `GET/POST/PUT/PATCH /api/v1/inventory`
- `GET/PUT /api/v1/settings`
- `GET /api/v1/reports/*`
- `GET /api/v1/reports/platform-summary`
- `GET /api/v1/audit-logs`

## Important Implementation Files

Backend:

- `backend/app/models/domain.py`: all SQLAlchemy models and enums
- `backend/alembic/versions/20260602_0001_initial_schema.py`: initial schema
- `backend/alembic/versions/20260609_0002_multi_cafe_loyalty_reviews.py`: multi-cafe, loyalty, reviews, QR/customer links
- `backend/app/core/security.py`: JWT cookies, CSRF, roles, cafe access helpers
- `backend/app/core/cafe_scope.py`: cafe resolution and slug helpers
- `backend/app/services/loyalty.py`: loyalty balance, preview, redeem, earn, reversal logic
- `backend/app/api/v1/*.py`: REST routers
- `backend/seed.py`: multi-cafe demo seed with owners, staff, menus, tables, orders, customers, reviews, inventory, and loyalty activity

Frontend:

- `frontend/app/page.tsx`: entry hub
- `frontend/app/customer/*`: customer cafe/menu routes
- `frontend/app/customer/orders/page.tsx`: customer order history
- `frontend/app/menu/track/[id]/page.tsx`: customer order tracking
- `frontend/app/qr/[token]/page.tsx`: QR resolver
- `frontend/components/customer/CustomerMenuExperience.tsx`: customer menu, cart, loyalty, guest warning, reviews
- `frontend/components/customer/CustomerAccountNav.tsx`: customer dashboard/orders/menu/logout navigation
- `frontend/app/admin/*`: system admin pages
- `frontend/app/owner/*`: cafe-owner pages
- `frontend/lib/services/*.ts`: typed API clients
- `frontend/components/shared/ImageUploadField.tsx`: Cloudinary-backed reusable image upload control
- `frontend/lib/api.ts`: Axios client, CSRF header, refresh retry
- `frontend/middleware.ts`: JWT role routing
- `frontend/store/authStore.ts`, `frontend/store/cartStore.ts`: client state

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

On hosted deployments where the frontend proxies `/api/v1` through Vercel, set `BACKEND_API_URL` or `NEXT_PUBLIC_API_URL` on the frontend build so rewrites point to the backend API. Google OAuth redirects back to the backend callback, then the backend sends a short-lived one-time ticket to `FRONTEND_AUTH_REDIRECT_URL`; the frontend exchanges that ticket through same-origin `/api/v1/auth/oauth/complete` so session cookies land on the frontend domain.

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

The demo seed is idempotent for core cafes/users/menu rows and creates realistic activity for dashboards.

Demo logins:

```text
platform admin: admin@swad-sync.com / demo1234
system admin:   system@swad-sync.com / demo1234
owner:          owner.himalayan@swad-sync.com / demo1234
owner:          owner.patan@swad-sync.com / demo1234
owner:          owner.pokhara@swad-sync.com / demo1234
waiter:         staff.himalayan@swad-sync.com / demo1234
kitchen staff:   barista.himalayan@swad-sync.com / demo1234
customer:       customer.riya@swad-sync.com / demo1234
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

If Next prints webpack cache restore warnings such as `No deserializer registered...` but compilation continues, clear stale cache:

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
- Configure Cloudinary signed uploads with the API secret only on backend.
- Use upload controls for cafe and menu images; do not accept conflicting manual URL entry where upload is the source of truth.
- Verify cookies are `Secure`, `httpOnly` where intended, and production-compatible.
- Verify `/admin/*`, `/owner/*`, `/staff/*`, customer login, Google login, customer order history, customer tracking, QR guest ordering, loyalty earning, and review moderation.

## Known Follow-Up Work

- End-to-end tests with seeded database.
- More complete owner/staff customer history panels.
- Receipt/PDF export.
- End-of-day close-out workflow.
- Real QR image generation/download instead of copyable QR URLs only.
- More complete report date filters and named item joins in item-revenue reports.
