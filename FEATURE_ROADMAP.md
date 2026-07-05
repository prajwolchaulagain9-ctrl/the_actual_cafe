# Swad Link Feature Improvement Plan

This roadmap prioritizes the unfinished operational flows first, then customer retention features, then platform expansion.

## Goals

- Make the core cafe workflow reliable end to end.
- Reduce manual work for staff and owners.
- Improve customer repeat orders and loyalty usage.
- Prepare the system for future multi-cafe support without breaking the single-cafe model.

## Priority Order

1. Finish broken or placeholder operational flows.
2. Improve customer-facing ordering and tracking.
3. Expand owner and admin analytics and controls.
4. Build platform admin tools for future cafes.
5. Add tests, monitoring, and regression protection.

## Phase 1: Finish Core Cafe Workflows

These are the highest-value gaps because they affect daily operations.

- Wire the kitchen screen to live KOT and order APIs instead of sample data.
- Replace remaining sample/static data in staff orders, inventory, and dashboard views with backend-backed data.
- Implement QR code image download/export on the table management screen.
- Add receipt/PDF export for completed orders and end-of-day close-out.
- Improve reports with proper date filters and named item joins for item-revenue views.
- Add seeded end-to-end tests for customer, QR guest, staff, owner, and admin flows.

Done means:

- Staff can take an order, send it to kitchen, update status, and close it out without placeholder behavior.
- Owners can export or review the main operational reports they need.
- The core flow is covered by regression tests.

## Phase 2: Improve Customer Experience

These features increase repeat usage and make the ordering flow more useful.

- Add reorder from past orders.
- Add favorites or saved items for faster repeat ordering.
- Improve live order tracking with clearer status updates and help actions.
- Add loyalty wallet visibility, including balance, redemption history, and expiry messaging.
- Improve guest-to-login conversion with a stronger handoff after QR ordering.
- Trigger a review prompt after eligible completed orders.

Done means:

- Customers can return to the app and repeat a past order with minimal friction.
- Loyalty and tracking are visible enough that customers understand the value of logging in.

## Phase 3: Expand Owner and Admin Operations

These features help the cafe make decisions instead of just processing transactions.

- Build a real customer CRM view with visit frequency, spend, khata balance, and notes.
- Add inventory consumption tracking by menu item, not just raw stock counts.
- Add low-stock alerts and suggested restock actions.
- Add staff shift summaries and handoff notes.
- Expand coupon, streak, and loyalty analytics so owners can see what is actually working.
- Add CSV or PDF export for key reports.

Done means:

- Owners can answer operational questions from the app without pulling data manually.
- The customer, inventory, and staff views are connected to real reporting data.

## Phase 4: Platform Expansion

This phase should wait until the single-cafe workflows are stable.

- Build out the Super Admin cafes page.
- Build out the Super Admin users page.
- Build out the Super Admin analytics page.
- Add onboarding tooling for future cafes, including unique login URL generation.
- Make the data model and permissions ready for more than one cafe if the business expands.

Done means:

- Platform admins can manage multiple cafes without changing the existing cafe flow.
- New cafe setup is repeatable and does not require manual backend edits.

## Phase 5: Quality and Safety

These workstreams should run alongside feature work.

- Add visual regression checks for mobile, tablet, desktop, and dark mode.
- Add API contract tests for auth, QR resolution, orders, payments, loyalty, and reports.
- Add performance budgets for public menu and dashboard pages.
- Add stronger logging and alerting around auth, QR resolution, payment, and KOT events.
- Keep route and role protections covered by tests.

Done means:

- Regressions are caught before production.
- The most important flows are measurable and debuggable.

## Recommended Delivery Sequence

1. Phase 1, items that remove placeholders and complete ops flows.
2. Phase 1, tests and reporting fixes.
3. Phase 2 customer experience upgrades.
4. Phase 3 owner/admin analytics and CRM.
5. Phase 4 platform expansion only after the single-cafe flow is stable.

## Non-Goals For Now

- Rewriting the app for multi-cafe tenancy before the core workflows are stable.
- Adding features that depend on external integrations unless they solve a clear current gap.
- Expanding dashboards with more charts before the underlying data and filters are reliable.
