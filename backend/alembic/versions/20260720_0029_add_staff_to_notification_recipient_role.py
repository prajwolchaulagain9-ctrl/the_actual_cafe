"""add staff value to notification_recipient_role enum

Revision ID: 20260720_0029
Revises: 20260714_0028
Create Date: 2026-07-20
"""
from alembic import op


revision = "20260720_0029"
down_revision = "20260714_0028"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE notification_recipient_role ADD VALUE IF NOT EXISTS 'staff'")


def downgrade() -> None:
    # PostgreSQL does not support removing values from enums.
    # This migration is forward-only for the enum change.
    pass
