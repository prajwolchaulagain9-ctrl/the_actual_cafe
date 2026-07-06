"""add requested_plan_tier to cafe_requests

Revision ID: 20260706_0023
Revises: 20260706_0022
Create Date: 2026-07-06
"""
from alembic import op
import sqlalchemy as sa


revision = "20260706_0023"
down_revision = "20260706_0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "cafe_requests",
        sa.Column("requested_plan_tier", sa.String(20), nullable=False, server_default="trial"),
    )
    op.alter_column("cafe_requests", "requested_plan_tier", server_default=None)


def downgrade() -> None:
    op.drop_column("cafe_requests", "requested_plan_tier")
