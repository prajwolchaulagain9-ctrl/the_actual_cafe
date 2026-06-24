"""add completed to order_status enum

Revision ID: 20260623_0006
Revises: 790c2d9e269d
Create Date: 2026-06-23 22:18:00.000000
"""
from alembic import op


revision = '20260623_0006'
down_revision = '790c2d9e269d'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE order_status ADD VALUE 'completed'")


def downgrade() -> None:
    op.execute("ALTER TYPE order_status RENAME TO order_status_old")
    op.execute("CREATE TYPE order_status AS ENUM('pending','confirmed','preparing','ready','served','billed','cancelled')")
    op.execute("ALTER TABLE orders ALTER COLUMN status TYPE order_status USING status::text::order_status")
    op.execute("DROP TYPE order_status_old")
