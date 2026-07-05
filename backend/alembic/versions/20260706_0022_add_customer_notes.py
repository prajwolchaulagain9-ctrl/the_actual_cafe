"""add customer crm notes

Revision ID: 20260706_0022
Revises: 20260704_0021
Create Date: 2026-07-06
"""
from alembic import op
import sqlalchemy as sa

revision = "20260706_0022"
down_revision = "20260704_0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("customers", sa.Column("crm_note", sa.String(length=2000), nullable=True))
    op.add_column("customers", sa.Column("crm_note_updated_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("customers", sa.Column("crm_note_updated_by", sa.String(length=100), nullable=True))


def downgrade() -> None:
    op.drop_column("customers", "crm_note_updated_by")
    op.drop_column("customers", "crm_note_updated_at")
    op.drop_column("customers", "crm_note")
