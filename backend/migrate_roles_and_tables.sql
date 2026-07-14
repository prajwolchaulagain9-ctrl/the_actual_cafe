-- CafePro Nepal — DB migration for single staff role + table assignment
-- Run this against your Supabase PostgreSQL database ONCE before deploying the new backend.

-- 1. Ensure 'staff' value exists in user_role enum (it already does per existing schema)
-- ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'staff';

-- 2. Migrate all non-essential staff roles to 'staff'
UPDATE users
SET role = 'staff'
WHERE role IN ('waiter', 'kitchen_staff', 'cashier', 'branch_admin', 'admin')
  AND role NOT IN ('cafe_owner', 'platform_admin', 'customer');

-- 3. Add assigned_staff_id column to tables (idempotent)
ALTER TABLE tables
  ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- 4. Add index for performance
CREATE INDEX IF NOT EXISTS ix_tables_assigned_staff ON tables(assigned_staff_id);

-- 5. Ensure notification_recipient_role enum has 'staff' value
-- (Only needed if your DB does not already have it — uncomment if so)
-- ALTER TYPE notification_recipient_role ADD VALUE IF NOT EXISTS 'staff';
