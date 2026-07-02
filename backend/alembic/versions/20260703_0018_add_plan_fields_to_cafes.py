"""add plan_expires_at and plan_tier to cafes

Revision ID: 20260703_0018
Revises: 20260702_0017
Create Date: 2026-07-03
"""
from alembic import op
import sqlalchemy as sa

revision = "20260703_0018"
down_revision = "20260702_0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("cafes", sa.Column("plan_tier", sa.String(20), nullable=False, server_default="trial"))
    op.add_column("cafes", sa.Column("plan_expires_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("cafes", "plan_expires_at")
    op.drop_column("cafes", "plan_tier")
