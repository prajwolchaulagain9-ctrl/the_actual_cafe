"""add cafe branch and table limits

Revision ID: 20260714_0028
Revises: 20260712_0027
Create Date: 2026-07-14
"""
from alembic import op
import sqlalchemy as sa


revision = "20260714_0028"
down_revision = "20260712_0027"

branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("cafe_brands", sa.Column("max_branches", sa.Integer(), nullable=True))
    op.add_column("cafes", sa.Column("max_tables", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("cafes", "max_tables")
    op.drop_column("cafe_brands", "max_branches")
