"""add cafe request contact fields

Revision ID: 20260624_0010
Revises: 20260624_0009
Create Date: 2026-06-24
"""
from alembic import op
import sqlalchemy as sa


revision = "20260624_0010"
down_revision = "20260624_0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("cafe_requests", sa.Column("whatsapp_number", sa.String(32), nullable=True))
    op.add_column("cafe_requests", sa.Column("location", sa.String(255), nullable=True))


def downgrade() -> None:
    op.drop_column("cafe_requests", "location")
    op.drop_column("cafe_requests", "whatsapp_number")
