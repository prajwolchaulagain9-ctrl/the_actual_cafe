# Swad-Sync App Features

This file explains the app features from a product and workflow point of view. For lower-level architecture, route maps, schemas, and endpoint details, see `HOW_IT_WORKS.md`.

## Overview

Swad-Sync is a multi-cafe ordering and operations platform. It supports four main dashboard experiences:

- Admin dashboard: platform-wide management across all cafes.
- Cafe owner dashboard: cafe-specific management for one assigned cafe.
- Staff dashboard: service, POS, kitchen, and order operations.
- Customer dashboard: cafe browsing, ordering, rewards, and reviews.

The app has a Next.js frontend, a FastAPI backend, PostgreSQL storage, Redis-backed sessions/rate limits, JWT cookie authentication, and Cloudinary-backed image uploads.

## Roles And Dashboards

### Admin

Admins manage the whole platform.

Dashboard route:

```text
/admin/dashboard
```

Admins can:

- View platform-wide revenue and order summaries.
- Manage cafe workspaces.
- Manage platform menu data where available.
- Manage tables and QR links.
- Moderate reviews.
- Manage loyalty rules.
- View inventory/admin pages.
- Access platform reports and audit logs through backend APIs.

The backend treats both `admin` and `platform_admin` as platform administrators.

### Cafe Owner

Cafe owners manage one assigned cafe.

Dashboard route:

```text
/owner/dashboard
```

Owners can:

- View cafe-level sales and operational reports.
- Manage their cafe menu and categories.
- Manage cafe tables and QR links.
- Reply to reviews for their cafe.
- Manage loyalty-related views where supported.
- View inventory for their cafe.
- Manage cafe-scoped staff where backend permissions allow it.

Cafe owners are scoped by `cafe_id`, so they cannot manage another cafe's resources.

### Staff

Staff operate day-to-day service workflows for one cafe.

Dashboard route:

```text
/staff/dashboard
```

Staff can:

- Open the POS screen.
- Send orders to the kitchen.
- View kitchen order queues.
- Review recent orders.
- Update order and table status through supported backend routes.

Staff users are scoped to their assigned `cafe_id`.

### Customer

Customers browse cafes, order food, earn loyalty points, and leave reviews.

Dashboard route:

```text
/customer/dashboard
```

Customers can:

- Browse active cafes.
- Open a cafe menu.
- Scan a table QR link.
- Add items to cart.
- Place authenticated orders.
- Track their latest order.
- View their authenticated order history.
- Earn loyalty points on eligible paid orders.
- Redeem loyalty points where rules allow.
- Submit reviews for eligible orders.
- Log out from customer dashboard, menu, and order pages through the shared customer account navigation.

Public customers can browse cafes and menus. QR guests can place table orders without logging in, but guest orders do not earn loyalty points.

## Authentication

The app supports email/password login, customer registration, staff password setup, and Google OAuth for customers.

### Login

Login endpoint:

```text
POST /api/v1/auth/login
```

How it works:

1. The user submits email and password.
2. The backend verifies the account, password, active status, and lockout state.
3. The backend sets authentication cookies:
   - `access_token`
   - `refresh_token`
   - `csrf_token`
4. The frontend fetches the current user with `/auth/me`.
5. The user is redirected to the dashboard for their role.

Role redirects:

```text
admin/platform_admin -> /admin/dashboard
cafe_owner          -> /owner/dashboard
staff               -> /staff/dashboard
customer            -> /customer/dashboard
```

### Customer Registration

Registration endpoint:

```text
POST /api/v1/auth/register-customer
```

How it works:

1. A new customer enters name, email, phone, and password.
2. The backend validates password rules and checks for duplicate email.
3. A `customer` user is created.
4. Auth cookies are set immediately.
5. The frontend redirects to `/customer/dashboard`.

### Google Sign-In

Google OAuth is customer-focused.

Flow:

1. Frontend sends the user to `/api/v1/auth/google/start`.
2. The backend redirects to Google.
3. Google redirects back to `/api/v1/auth/google/callback`.
4. The backend creates or finds a customer account.
5. The backend creates a session and a short-lived one-time OAuth ticket.
6. The backend redirects to the configured frontend callback URL.
7. The frontend exchanges the ticket through `/api/v1/auth/oauth/complete` so cookies are set on the frontend domain.
8. The frontend loads `/auth/me` and redirects the customer to `/customer/dashboard`.

### Session Refresh

Refresh endpoint:

```text
POST /api/v1/auth/refresh
```

How it works:

- Refresh tokens are stored in Redis by user and token ID.
- Refresh rotates tokens.
- Refresh token replay invalidates all sessions for that user.
- State-changing requests include `X-CSRF-Token`.

### Account Lockout

Failed login protection:

- 5 failed attempts: temporary lock.
- 10 failed attempts in 24 hours: permanent lock until admin unlock.
- Login errors stay generic to avoid leaking account details.

## Cafe Management

Cafe management lets the platform support multiple cafe workspaces.

Main API routes:

```text
GET    /api/v1/cafes
POST   /api/v1/cafes
PATCH  /api/v1/cafes/{cafe_id}
GET    /api/v1/cafes/{cafe_id}/public-menu
```

Features:

- List active cafes for customers.
- Create cafe workspaces from admin.
- Edit cafe name, slug, description, contact details, owner, status, and image.
- Assign cafe owners.
- Load public menu data for customer ordering.

How public listing works:

1. Customer dashboard calls `GET /cafes`.
2. Backend returns active cafes ordered by name.
3. Frontend displays cafe cards with image, address, and description.
4. Selecting a cafe opens its menu route.

## Menu Management

Menu management covers categories and menu items.

Main API routes:

```text
GET    /api/v1/menu/categories
POST   /api/v1/menu/categories
PUT    /api/v1/menu/categories/{category_id}
DELETE /api/v1/menu/categories/{category_id}

GET    /api/v1/menu/items
POST   /api/v1/menu/items
PUT    /api/v1/menu/items/{item_id}
DELETE /api/v1/menu/items/{item_id}
PATCH  /api/v1/menu/items/{item_id}/toggle
```

Features:

- Create and edit categories.
- Create and edit menu items.
- Upload item images.
- Set item price, description, category, and availability.
- Hide unavailable items from customer menus.
- Scope menu data by cafe for owners and staff.

How customer menu loading works:

1. Customer opens a cafe or table menu page.
2. Frontend calls `/cafes/{cafe_id}/public-menu`.
3. Backend returns cafe info, active categories, available items, table info if present, and review summary.
4. Frontend renders menu cards and cart controls.

## Image Uploads

Images are uploaded through Cloudinary signed upload flow.

Supported image areas:

- Cafe images.
- Menu item images.

How it works:

1. Frontend requests an upload signature.
2. Frontend uploads directly to Cloudinary.
3. Cloudinary returns an image URL.
4. The image URL is stored on the cafe or menu item record.

This avoids sending large image files through the backend API.

## Tables And QR Ordering

Tables represent physical cafe tables and can have QR tokens.

Main API routes:

```text
GET   /api/v1/tables
POST  /api/v1/tables
PUT   /api/v1/tables/{table_id}
PATCH /api/v1/tables/{table_id}/status
POST  /api/v1/tables/{table_id}/regenerate-qr
GET   /api/v1/qr/{qr_token}
```

Features:

- Create and edit tables.
- Track table capacity, floor, and status.
- Generate QR-aware customer menu URLs.
- Regenerate QR tokens.
- Resolve scanned QR tokens.

QR flow:

1. A customer scans `/qr/{token}`.
2. Frontend calls `/api/v1/qr/{token}`.
3. Backend validates the token and returns cafe/table context.
4. Frontend stores QR context in session storage.
5. Customer is redirected to:

```text
/customer/cafes/{cafeId}/tables/{tableId}/menu?qr={qrToken}
```

QR guest behavior:

- Guests can order from a valid QR context.
- Guests must confirm they are skipping login.
- Guest orders do not earn loyalty points.

## Customer Ordering

Ordering supports staff-created orders, logged-in customer orders, and QR guest orders.

Main API routes:

```text
GET    /api/v1/orders
POST   /api/v1/orders
GET    /api/v1/orders/me
GET    /api/v1/orders/me/{order_id}
GET    /api/v1/orders/{order_id}
PUT    /api/v1/orders/{order_id}
PATCH  /api/v1/orders/{order_id}/status
POST   /api/v1/orders/{order_id}/items
PATCH  /api/v1/orders/{order_id}/pay
POST   /api/v1/orders/{order_id}/cancel
```

Order creation rules:

- Staff can create orders for their cafe.
- Logged-in customers can create customer orders.
- QR guests can create orders only with a valid QR token.
- Non-QR unauthenticated orders are blocked.
- Items must belong to the cafe and be available.
- `/orders/me` returns only orders owned by the signed-in customer.
- `/orders/me/{order_id}` allows customers to track only their own order.

Money calculation:

```text
subtotal = sum(order items)
vat = subtotal * 13%
grand total = subtotal + vat - discounts
```

After payment:

- Order payment status is updated.
- Bill number and payment method are stored.
- Loyalty points are awarded if the order is eligible.

Cancelled orders:

- Do not earn points.
- Reverse loyalty redemption where needed.

Customer history and tracking:

1. After a logged-in customer places an order, the frontend stores the latest order ID in the cart store.
2. `/customer/orders` calls `GET /api/v1/orders/me` and displays previous and active orders with status, totals, order type, and placed time.
3. `/menu/track/{orderId}` calls `GET /api/v1/orders/me/{orderId}` when possible and renders the live status, items, totals, and waiter-help UI.
4. The customer account navigation links to dashboard, cafe selection, order history, latest order tracking, and logout.

## Staff POS

Staff POS is the counter ordering interface.

Route:

```text
/staff/pos
```

Features:

- Load menu categories and items.
- Search menu items.
- Add items to the current order.
- Adjust item quantity.
- Clear cart after sending to kitchen.
- Trigger kitchen ticket behavior.

How it works:

1. Staff selects items.
2. Cart state is stored in frontend state.
3. Staff sends the order to kitchen.
4. The UI clears the current cart and dispatches a kitchen ticket event.

## Kitchen Display

Kitchen display helps staff process pending and preparing orders.

Route:

```text
/staff/kitchen
```

Features:

- Show pending orders.
- Move orders into preparing.
- Mark prepared orders as ready.
- Separate pending and preparing queues.

Current implementation includes sample UI behavior. Backend KOT routes exist for active kitchen tickets and item status updates.

## Order History

Staff order history is available at:

```text
/staff/orders
```

Features:

- Show recent orders.
- Display table, time, items, total, and status.

Current frontend data is sample/static in places, while backend order APIs support real order listing and status updates.

## Loyalty And Rewards

Loyalty lets customers earn and redeem points.

Main API routes:

```text
GET   /api/v1/loyalty/rules
PATCH /api/v1/loyalty/rules
GET   /api/v1/loyalty/me
POST  /api/v1/loyalty/redeem-preview
```

Features:

- Configure earning rate.
- Configure redemption rate.
- Set minimum points.
- Cap maximum discount amount.
- Cap maximum discount percentage.
- Optionally expire points.
- Show customer balance and ledger.
- Preview redemption during checkout.

Eligibility:

- Only logged-in customers earn points.
- QR guest orders do not earn points.
- Cancelled orders do not earn points.
- Unpaid orders do not earn points.
- Points are awarded after eligible payment.

## Reviews

Reviews support customer feedback and owner/staff replies.

Main API routes:

```text
GET   /api/v1/reviews
POST  /api/v1/reviews
PATCH /api/v1/reviews/{review_id}/moderation
POST  /api/v1/reviews/{review_id}/reply
```

Features:

- Customers submit reviews.
- Public pages show published reviews.
- Admins moderate reviews.
- Owners and staff reply to reviews for their cafe.
- Admins can see and manage reviews platform-wide.

Rules:

- Only customers can submit reviews.
- If a review is tied to an order, the customer must own that order.
- Owner and staff replies are cafe-scoped.

## Reports

Reports expose platform and cafe analytics.

Main API routes:

```text
GET /api/v1/reports/platform-summary
GET /api/v1/reports/summary
GET /api/v1/reports/payments
GET /api/v1/reports/items
GET /api/v1/reports/staff
GET /api/v1/reports/hourly-heatmap
```

Features:

- Platform summary for admins.
- Cafe summary for owner/staff contexts.
- Payment breakdown.
- Item revenue.
- Staff report rows.
- Hourly heatmap data.

Frontend dashboards currently use a mix of real backend-backed data and basic/static visual placeholders.

## Inventory

Inventory tracks cafe stock and supply data.

Main API routes:

```text
GET   /api/v1/inventory
POST  /api/v1/inventory
PUT   /api/v1/inventory/{inventory_id}
PATCH /api/v1/inventory/{inventory_id}/stock
```

Features:

- List inventory items.
- Create inventory records.
- Edit inventory records.
- Update stock quantity.
- Scope inventory by cafe.

The frontend inventory screen is still mostly placeholder/sample UI.

## Customers And Khata

Customer management supports cafe customer records and credit/payment tracking.

Main API routes:

```text
GET  /api/v1/customers
POST /api/v1/customers
GET  /api/v1/customers/{customer_id}
POST /api/v1/customers/{customer_id}/charge
POST /api/v1/customers/{customer_id}/payment
```

Features:

- List cafe customers.
- Create customer records.
- View customer details.
- Add credit charges.
- Record payments.

These backend capabilities are available for cafe operations and can be expanded in the frontend.

## Staff Management

Staff management lets admins and cafe owners manage operational users.

Main API routes:

```text
GET   /api/v1/staff
POST  /api/v1/staff
PUT   /api/v1/staff/{staff_id}
PATCH /api/v1/staff/{staff_id}/deactivate
PATCH /api/v1/staff/{staff_id}/unlock
POST  /api/v1/staff/{staff_id}/reset-password
```

Features:

- List staff and cafe owner users.
- Create staff or owner accounts.
- Generate password setup links.
- Edit staff details and roles.
- Deactivate staff.
- Unlock locked accounts.
- Reset staff passwords.

Scoping:

- Platform admins can manage across cafes.
- Cafe owners can manage users scoped to their cafe.

## Settings

Settings store cafe-level configuration.

Main API routes:

```text
GET /api/v1/settings
PUT /api/v1/settings
```

Features:

- Read cafe settings.
- Update cafe settings with admin password confirmation.
- Audit settings changes.

## Audit Logs

Audit logs capture important admin, auth, and operational actions.

Main API route:

```text
GET /api/v1/audit-logs
```

Examples of audited actions:

- Login success and failure.
- Account lock and unlock.
- Cafe creation and update.
- Menu changes.
- Table changes.
- Settings changes.
- Review moderation.
- Staff changes.

Audit logs help trace who changed what and when.

## Realtime And KOT

The backend includes Socket.io support and KOT routes.

KOT routes:

```text
GET   /api/v1/kot/active
PATCH /api/v1/kot/items/{item_id}/status
```

Features:

- Retrieve active kitchen tickets.
- Update kitchen item status.
- Support realtime operational flows through Socket.io.

The frontend kitchen screen currently demonstrates the workflow and can be wired more deeply to KOT APIs.

## Public Landing And Legacy Menu Pages

The app includes a public landing page and older menu pages.

Routes:

```text
/
/menu
/menu/browse
/menu/cart
/menu/track/{id}
```

Purpose:

- Public marketing/entry page.
- Customer ordering entry points.
- Legacy/demo browse, cart, and tracking screens.

The current customer-first flow should use `/customer/dashboard` and cafe-specific menu pages.

## Performance Notes

Cafe listing:

- Customer dashboard calls `/api/v1/cafes`.
- The backend query is simple: active cafes ordered by name.
- In production, a Supabase pooler URL in a distant region can add network latency.
- The frontend avoids unnecessary `/auth/me` calls for logged-out visitors to keep public cafe listing faster.

Images:

- Cafe and menu images are remote URLs.
- Slow image hosts can make the page feel slower even if the API is fast.
- Browser Network tab should be used to separate API latency from image latency.

## Current Gaps

These areas exist but are not fully finished end to end:

- Inventory frontend is mostly placeholder/sample UI.
- Staff orders page uses sample data in places.
- Kitchen page demonstrates workflow and should be fully wired to KOT/order APIs.
- Receipt/PDF export is not implemented.
- QR code image download is not fully implemented; URL copy is available.
- E2E tests are not yet present.
- Some dashboard charts are basic or partially static.
