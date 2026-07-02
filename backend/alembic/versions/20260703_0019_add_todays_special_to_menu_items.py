"""add is_todays_special and special_note to menu_items

Revision ID: 20260703_0019
Revises: 20260703_0018
Create Date: 2026-07-03
"""
from alembic import op
import sqlalchemy as sa

revision = "20260703_0019"
down_revision = "20260703_0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("menu_items", sa.Column("is_todays_special", sa.Boolean(), nullable=False, server_default="false"))
    op.add_column("menu_items", sa.Column("special_note", sa.String(200), nullable=True))


def downgrade() -> None:
    op.drop_column("menu_items", "special_note")
    op.drop_column("menu_items", "is_todays_special")
