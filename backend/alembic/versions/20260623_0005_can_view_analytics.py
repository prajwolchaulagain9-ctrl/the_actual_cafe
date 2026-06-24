"""add can_view_analytics column to users

Revision ID: 20260623_0005
Revises: 20260620_0004
Create Date: 2026-06-23
"""
from alembic import op
import sqlalchemy as sa

revision = "20260623_0005"
down_revision = "20260620_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("can_view_analytics", sa.Boolean(), nullable=False, server_default=sa.text("false")))


def downgrade() -> None:
    op.drop_column("users", "can_view_analytics")
