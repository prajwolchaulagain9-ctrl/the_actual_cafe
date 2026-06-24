"""add cashier to user_role enum

Revision ID: 790c2d9e269d
Revises: 20260623_0005
Create Date: 2026-06-23 08:39:45.297846
"""
from alembic import op
import sqlalchemy as sa


revision = '790c2d9e269d'
down_revision = '20260623_0005'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE user_role ADD VALUE 'cashier'")


def downgrade() -> None:
    op.execute("ALTER TYPE user_role RENAME TO user_role_old")
    op.execute("CREATE TYPE user_role AS ENUM('platform_admin','cafe_owner','admin','staff','waiter','kitchen_staff','customer')")
    op.execute("ALTER TABLE users ALTER COLUMN role TYPE user_role USING role::text::user_role")
    op.execute("DROP TYPE user_role_old")

