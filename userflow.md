# User Flows

This file documents the current role-by-role product flows in the codebase as implemented now.

## 1. Customer Flow

### Entry
- Customer starts on the public landing page at `/`.
- If the cafe uses QR gating, the customer scans the table QR code and is sent to `/qr/[token]`.
- The QR route resolves the table, stores the scan session, and routes the customer into login.
- If the customer is not logged in yet, `/auth/login` is shown in customer mode.
- If the customer is already authenticated, they can continue into the customer portal.

### Main Loop
- Customer lands on `/customer/dashboard` for cafe info, active order status, loyalty, and order history.
- Customer opens `/customer/menu` or `/customer/tables/[tableId]/menu` to browse menu items.
- Customer adds items to cart and reviews them at `/menu/cart`.
- Customer places the order and can track it at `/menu/track/[id]` or `/customer/track/[id]`.
- If a customer account is required or missing profile data exists, `/customer/complete-profile` is used.
- Customer can return to `/customer/orders` to review previous orders.
- Customer can use `/customer/loyalty` to view points and rewards.

### Service Actions
- Customer can call the waiter from the live tracking screen.
- Customer can leave reviews where enabled.
- Customer can re-enter the menu using the bottom navigation or cafe-specific links.

## 2. Cafe Owner Flow

### Entry
- Owner signs in through `/himalayan-admin-x8f9a`.
- After login, the owner lands in the `/owner/*` portal.

### Daily Ops
- Owner checks `/owner/dashboard` for revenue, orders, payment mix, and traffic.
- Owner uses `/owner/analytics` for date-ranged reporting and period comparisons.
- Owner manages menu items and categories at `/owner/menu`.
- Owner manages tables and QR codes at `/owner/tables`.
- Owner monitors inventory at `/owner/inventory` and can review consumption and restock data.
- Owner manages customers at `/owner/customers`, including CRM notes, khata, and customer spend history.
- Owner manages staff at `/owner/staff`, including role creation, deactivation, password reset, and analytics permissions.
- Owner moderates reviews at `/owner/reviews`.
- Owner configures loyalty at `/owner/loyalty` and streaks at `/owner/streaks`.
- Owner manages coupons at `/owner/coupons`.
- Owner edits cafe profile and branding at `/owner/cafes`.
- Owner uses `/owner/security` for sensitive account actions.

### Ownership Rules
- Owner can create admins and lower-level staff.
- Owner is the highest cafe-level role and can see the broadest cafe management surface.

## 3. Cafe Admin Flow

### Entry
- Admin signs in through `/himalayan-admin-x8f9a`.
- After login, the admin is routed into the `/admin/*` portal.

### Daily Ops
- Admin checks `/admin/dashboard` and `/admin/analytics` for business overview.
- Admin maintains cafe profile at `/admin/cafes`.
- Admin moderates reviews at `/admin/reviews`.
- Admin manages menu and inventory at `/admin/menu` and `/admin/inventory`.
- Admin manages customers at `/admin/customers`.
- Admin configures loyalty and streaks at `/admin/loyalty` and `/admin/streaks`.
- Admin manages tables at `/admin/tables`.
- Admin uses `/admin/coupons` and `/admin/security` when needed.
- Admin manages staff at `/admin/staff`, but cannot create another admin.

### Ownership Rules
- Admin can create staff, waiter, and kitchen staff accounts.
- Admin cannot elevate another user to admin.

## 4. Staff Flow

### Entry
- Staff signs in through `/himalayan-admin-x8f9a`.
- Staff are routed into the `/staff/*` portal.

### Shift Flow
- Staff opens `/staff/dashboard` to see live shift summary and handoff notes.
- Staff uses `/staff/pos` to create counter orders.
- Staff uses `/staff/orders` to manage the live queue.
- Kitchen staff uses `/staff/kitchen` as the kitchen display system.
- Cashiers use `/staff/cashier` for payment and counter actions.

### Handoff and Alerts
- Staff can create handoff notes from the dashboard for the next shift.
- Staff receives live order and status updates through the websocket-backed staff UI.

### Role Behavior
- Waiter, kitchen staff, staff, admin, and owner can all reach the staff portal.
- Which actions are visible depends on the role and the current feature gates.

## 5. Super Admin Flow

### Entry
- Platform admin signs in through `/suhfaksfndjsafkja`.
- After login, the platform admin lands in `/super-admin/*`.

### Platform Operations
- Platform admin reviews `/super-admin/dashboard` for the global overview.
- Platform admin manages cafes at `/super-admin/cafes` and inspects cafe detail pages at `/super-admin/cafes/[id]`.
- Platform admin manages users at `/super-admin/users`.
- Platform admin reviews platform analytics at `/super-admin/analytics`.
- Platform admin checks the audit log at `/super-admin/activity`.
- Platform admin manages subscriptions at `/super-admin/subscriptions`.

### Permissions
- Platform admin is the only role allowed into the super-admin portal.
- All other roles are blocked from `/super-admin/*` by routing guards.

## 6. Cross-Cutting Rules

- QR scan session is required before customer auth can proceed.
- Role-specific middleware prevents users from opening the wrong portal.
- Login routes redirect users to the correct post-login dashboard based on role.
- Customer, staff, and platform actions emit audit logs where enabled.
- Inventory, customer CRM, staff summary, and reporting flows are now part of the main product surface.
