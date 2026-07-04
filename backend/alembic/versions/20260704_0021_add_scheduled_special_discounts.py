"""add scheduled special discounts to menu items

Revision ID: 20260704_0021
Revises: 20260704_0020
Create Date: 2026-07-04
"""
from alembic import op
import sqlalchemy as sa


revision = "20260704_0021"
down_revision = "20260704_0020"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("menu_items", sa.Column("special_event_name", sa.String(100), nullable=True))
    op.add_column("menu_items", sa.Column("special_discount_type", sa.String(20), nullable=True))
    op.add_column("menu_items", sa.Column("special_discount_value", sa.Numeric(10, 2), nullable=True))
    op.add_column("menu_items", sa.Column("special_starts_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("menu_items", sa.Column("special_ends_at", sa.DateTime(timezone=True), nullable=True))
    op.create_check_constraint(
        "ck_menu_items_special_discount_type",
        "menu_items",
        "special_discount_type IS NULL OR special_discount_type IN ('percentage', 'flat')",
    )
    op.create_check_constraint(
        "ck_menu_items_special_discount_positive",
        "menu_items",
        "special_discount_value IS NULL OR special_discount_value > 0",
    )


def downgrade() -> None:
    op.drop_constraint("ck_menu_items_special_discount_positive", "menu_items", type_="check")
    op.drop_constraint("ck_menu_items_special_discount_type", "menu_items", type_="check")
    op.drop_column("menu_items", "special_ends_at")
    op.drop_column("menu_items", "special_starts_at")
    op.drop_column("menu_items", "special_discount_value")
    op.drop_column("menu_items", "special_discount_type")
    op.drop_column("menu_items", "special_event_name")
