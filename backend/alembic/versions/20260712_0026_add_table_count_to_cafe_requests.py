
"""add table_count to cafe_requests

Revision ID: 20260712_0026
Revises: 20260707_0025
Create Date: 2026-07-12
"""
from alembic import op
import sqlalchemy as sa


revision = "20260712_0026"
down_revision = "20260707_0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "cafe_requests",
        sa.Column("table_count", sa.Integer(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("cafe_requests", "table_count")
