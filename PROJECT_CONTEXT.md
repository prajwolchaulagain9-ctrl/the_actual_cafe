# CafePro Nepal Project Context

Read this first when starting work on the repo. It is intentionally compact and points to the files that matter most.

## Start Here

- Product: multi-cafe ordering and operations platform for Nepal cafes.
- Frontend: Next.js 14 App Router in `frontend/`.
- Backend: FastAPI in `backend/app/`.
- Database: PostgreSQL with async SQLAlchemy and Alembic migrations.
- Auth: cookie JWT with refresh rotation, CSRF header for state-changing API calls.
- Realtime: Socket.io.
- Main architecture doc: `HOW_IT_WORKS.md`.
- Setup and verification commands: `README.md`.

The current product supports platform admins, cafe owners, staff, logged-in customers, and QR guests.

## Current Architecture

Backend owns business rules and cafe scoping. Frontend uses typed service modules and route-level experiences for customer, system admin, cafe owner, and staff workflows.

Important backend files:

- `backend/app/models/domain.py`: SQLAlchemy models and enums.
- `backend/alembic/versions/20260602_0001_initial_schema.py`: initial schema.
- `backend/alembic/versions/20260609_0002_multi_cafe_loyalty_reviews.py`: multi-cafe, loyalty, reviews, customer/QR links.
- `backend/app/core/security.py`: auth, cookies, CSRF, role guards.
- `backend/app/core/cafe_scope.py`: cafe resolution and scoping helpers.
- `backend/app/services/loyalty.py`: points, redemption, earning, reversal logic.
- `backend/app/api/v1/`: FastAPI routers.
- `backend/seed.py`: multi-cafe demo seed for owners, staff, menus, tables, customers, orders, reviews, inventory, settings, and loyalty.

Important frontend files:

- `frontend/app/page.tsx`: entry hub.
- `frontend/app/customer/`: customer cafe/menu/order routes.
- `frontend/app/qr/[token]/page.tsx`: QR token resolver.
- `frontend/components/customer/CustomerMenuExperience.tsx`: customer menu, cart, checkout, QR guest warning, loyalty preview, reviews.
- `frontend/app/admin/`: platform/system admin pages.
- `frontend/app/owner/`: cafe owner portal pages.
- `frontend/components/shared/ImageUploadField.tsx`: Cloudinary-backed image upload control.
- `frontend/app/staff/`: staff POS/kitchen/order routes.
- `frontend/lib/api.ts`: Axios client, CSRF header, refresh retry.
- `frontend/lib/services/`: typed API service modules.
- `frontend/middleware.ts`: route role protection using JWT cookie.
- `frontend/store/authStore.ts` and `frontend/store/cartStore.ts`: client state.

## Roles And Access

Backend roles are defined by `UserRole` in `backend/app/models/domain.py`:

- `platform_admin`: manages all cafes, users, loyalty rules, QR/table links, reviews, platform reports, and audit logs.
- `cafe_owner`: manages one assigned `cafe_id`.
- `staff`: operates cafe-scoped POS, kitchen, orders, tables, customers, inventory, and reports.
- `customer`: authenticated ordering, loyalty, and review user.
- `admin`: legacy alias treated as platform admin.

Cafe owner and staff access must be scoped to `user.cafe_id`. Platform admin can operate across cafes. Customer routes may browse public menu data, but non-QR checkout requires login.

## Key Routes

Frontend:

- `/`: entry hub.
- `/auth/login`: shared login.
- `/customer`: cafe selection.
- `/customer/cafes/[cafeId]/menu`: customer menu.
- `/customer/cafes/[cafeId]/tables/[tableId]/menu?qr=...`: QR table menu.
- `/qr/[token]`: resolves QR token and redirects to customer table menu.
- `/admin/dashboard`: platform/system admin dashboard.
- `/admin/cafes`: cafe management.
- `/owner/dashboard`: cafe owner dashboard.
- `/owner/menu`: menu management.
- `/owner/tables`: table and QR management.
- `/owner/loyalty`: loyalty tools.
- `/owner/reviews`: owner replies and cafe-scoped review work.
- `/staff`, `/staff/pos`, `/staff/kitchen`, `/staff/orders`: staff workflows.

Backend:

- `/api/v1/auth/*`: login, refresh, logout, current user, customer registration.
- `/api/v1/cafes*`: cafe management and public menu.
- `/api/v1/qr/{qr_token}`: QR table resolution.
- `/api/v1/tables*`: table and QR management.
- `/api/v1/menu/*`: categories and menu items.
- `/api/v1/orders*`: order creation, updates, payment, cancellation.
- `/api/v1/loyalty/*`: rules, balance, redemption preview.
- `/api/v1/reviews*`: public reviews, submission, moderation, replies.

## Critical Business Rules

- Every operational resource should be cafe-scoped unless it is explicitly platform-wide.
- Owner/staff APIs must resolve or validate cafe access through the security/cafe scope helpers.
- Logged-in customer orders attach `customer_user_id`.
- QR guest orders attach `guest_session_id` and require a valid `qr_token`.
- Guest ordering is allowed only from valid QR table context.
- Guest orders never earn loyalty points.
- Non-QR unauthenticated ordering is rejected.
- Loyalty is platform-funded and configured by platform admin.
- Points accrue only for logged-in customer orders after paid/completed eligibility.
- Cancelled or unpaid orders do not earn points.
- Loyalty redemptions must respect minimum points and max discount caps.
- Only logged-in customers can submit reviews.
- Owners/staff can reply only to reviews scoped to their cafe.
- Platform admin can moderate reviews globally.
- Cafe and menu images are uploaded through Cloudinary-backed upload controls. Do not provide conflicting manual URL fields for the same editable image.

## Verification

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

If Next.js prints webpack pack cache warnings such as `No deserializer registered...` but continues compiling, clear stale cache:

```powershell
Remove-Item -LiteralPath .next\cache -Recurse -Force
```

## Known Gaps

- End-to-end tests with a seeded database are still needed.
- QR image download is not fully implemented as generated QR image export.
- Owner/staff customer history and reporting panels can be expanded.
- Receipt/PDF export and close-out workflows remain follow-up work.
- More visual regression checks across mobile, tablet, desktop, and dark mode would improve confidence.
- Report date filters and named item joins in owner item-revenue reports can be improved.
