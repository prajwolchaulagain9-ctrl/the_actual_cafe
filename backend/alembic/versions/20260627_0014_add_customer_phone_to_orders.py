"""add customer_phone to orders

Revision ID: 20260627_0014
Revises: 20260625_0013
Create Date: 2026-06-27
"""
from alembic import op
import sqlalchemy as sa


revision = "20260627_0014"
down_revision = "20260625_0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("customer_phone", sa.String(length=20), nullable=True))


def downgrade() -> None:
    op.drop_column("orders", "customer_phone")
