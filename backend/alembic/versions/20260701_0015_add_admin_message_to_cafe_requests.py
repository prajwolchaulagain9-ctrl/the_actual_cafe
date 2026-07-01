"""add admin_message to cafe_requests

Revision ID: 20260701_0015
Revises: 20260627_0014
Create Date: 2026-07-01
"""
from alembic import op
import sqlalchemy as sa


revision = "20260701_0015"
down_revision = "20260627_0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("cafe_requests", sa.Column("admin_message", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("cafe_requests", "admin_message")
