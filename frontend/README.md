# Swad-Sync Frontend

This is the Next.js 14 App Router frontend for Swad-Sync, a single-cafe product. It serves customer ordering, QR table ordering, a system admin portal, a separate cafe owner portal, and staff workflows.

Read the root `PROJECT_CONTEXT.md` first for the full product map.

## App Shape

- Framework: Next.js 14 App Router.
- Styling: Tailwind CSS plus project UI components.
- API client: Axios in `lib/api.ts`.
- Auth: backend-set JWT cookies; middleware reads `access_token`.
- CSRF: `lib/api.ts` sends `X-CSRF-Token` from the readable `csrf_token` cookie for state-changing requests.
- State: Zustand stores in `store/`.
- Backend base URL: `NEXT_PUBLIC_API_URL`.
- Hosted backend rewrite URL: `BACKEND_API_URL` or `NEXT_PUBLIC_API_URL` in `next.config.mjs`.
- Socket URL: `NEXT_PUBLIC_SOCKET_URL`.

## Route Map

Customer:

- `app/page.tsx`: entry hub for customers and staff/admin login.
- `app/customer/dashboard/page.tsx`: customer home showing the cafe with a "View menu" CTA, order history, latest tracking, loyalty/review actions, and logout navigation.
- `app/customer/orders/page.tsx`: authenticated customer order history.
- `app/customer/menu/page.tsx`: logged-in or public cafe menu flow.
- `app/customer/tables/[tableId]/menu/page.tsx`: table-aware QR menu flow.
- `app/menu/track/[id]/page.tsx`: customer order tracking with live order details when the signed-in customer owns the order.
- `app/qr/[token]/page.tsx`: QR resolver that redirects to the table menu route.
- `components/customer/CustomerMenuExperience.tsx`: main customer menu/cart/checkout/review/loyalty experience.
- `components/customer/CustomerAccountNav.tsx`: shared customer navigation for dashboard, menu, orders, tracking, and logout.

System admin:

- `app/admin/dashboard/page.tsx`: single-cafe revenue, traffic, and system metrics.
- `app/admin/cafes/page.tsx`: Cafe Profile editor (name, name_ne, address, phone, email, description, image) backed by `GET/PUT /cafe/profile`.

Cafe owner:

- `app/owner/dashboard/page.tsx`: revenue, traffic, payment mix, and item performance.
- `app/owner/menu/page.tsx`: menu and category management.
- `app/owner/tables/page.tsx`: table and QR management.
- `app/owner/reviews/page.tsx`: review replies and review visibility.
- `app/owner/loyalty/page.tsx`: loyalty rule visibility/editing through existing service flow.
- `app/owner/inventory/page.tsx`: cafe inventory tools.

Staff:

- `app/staff/page.tsx`: staff landing.
- `app/staff/pos/page.tsx`: POS.
- `app/staff/kitchen/page.tsx`: kitchen workflow.
- `app/staff/orders/page.tsx`: order operations.

Auth:

- `app/auth/login/page.tsx`: shared login for platform admin, cafe owner, staff, and customer.
- `app/auth/oauth/callback/page.tsx`: Google OAuth frontend handoff page; exchanges backend-issued one-time tickets through the same-origin API proxy before loading `/auth/me`.
- `middleware.ts`: protects `/admin/*`, `/owner/*`, and `/staff/*` using normalized roles from JWT.

## Service Modules

Typed API calls live in `lib/services/`:

- `authService.ts`: login, logout, customer registration, current user.
- `cafeService.ts`: cafe profile read/update (`getCafeProfile`/`updateCafeProfile`) and public menu (`getPublicMenu(tableId?)`).
- `menuService.ts`: categories and menu items.
- `orderService.ts`: order create/update/pay/cancel plus customer-owned order history and tracking reads.
- `qrService.ts`: QR token resolution.
- `loyaltyService.ts`: loyalty rules, customer balance, redeem preview.
- `reportService.ts`: cafe reports.
- `reviewService.ts`: reviews, moderation, replies.
- Additional modules cover customers, inventory, reports, staff, tables, uploads, and settings.

Use these service modules instead of ad hoc `fetch` calls so CSRF, refresh retry, and response typing stay consistent.

## Role Rules

Frontend middleware allows:

- `/admin/*`: `ADMIN`, `PLATFORM_ADMIN`.
- `/owner/*`: `CAFE_OWNER`.
- `/staff/*`: `STAFF`, `ADMIN`, `PLATFORM_ADMIN`, `CAFE_OWNER`.
- `/customer/*`: public browsing where supported; checkout business rules are enforced by backend.
- `/customer/orders`: requires a customer session because it calls `/orders/me`.

Backend remains the source of truth for permissions.

## Critical UX Rules

- Customer flows are mobile-first.
- QR guests must see the warning that skipping login means no loyalty points.
- Sticky cart/checkout controls should remain usable on mobile.
- Admin and owner pages should work as dense tablet/desktop dashboards.
- Cafe and menu image inputs use upload controls backed by Cloudinary signed uploads. Avoid parallel manual URL fields for the same image.
- Avoid horizontal overflow and nested cards.
- Loading states should use skeleton/blur patterns and respect reduced motion.
- Keep warm cafe branding without making the UI one-color or low contrast.

## Environment

Create `.env.local` in `frontend/`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:8000
JWT_SECRET_KEY=same-value-as-backend-for-next-middleware
```

`JWT_SECRET_KEY` must match the backend value because `middleware.ts` verifies the cookie.

For hosted Vercel deployments, set `BACKEND_API_URL` or `NEXT_PUBLIC_API_URL` to the backend API origin so `/api/v1/*` rewrites can proxy requests. Google OAuth should redirect to the backend callback, and the backend should use `FRONTEND_AUTH_REDIRECT_URL=https://your-frontend/auth/oauth/callback`.

## Commands

```powershell
cd D:\actual_product\cafepro-nepal\frontend
npm install
npm run dev
npm run typecheck
npm run build
```

Open `http://localhost:3000` for local development.

If Next.js prints webpack pack cache warnings such as `No deserializer registered...` but compilation continues, clear stale cache:

```powershell
Remove-Item -LiteralPath .next\cache -Recurse -Force
```

## Build Notes

- A successful production build may still show stale webpack cache restore warnings before compiling.
- Treat lint/type errors as real build blockers.
- Keep generated `.next/` output out of source changes.
- Do not bypass service modules or backend RBAC to make a page work locally.
