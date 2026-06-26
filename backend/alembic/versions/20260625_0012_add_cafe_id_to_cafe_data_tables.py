"""add cafe_id to categories, menu_items, tables, inventory

Revision ID: 20260625_0012
Revises: 20260624_0011
Create Date: 2026-06-25
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


revision = "20260625_0012"
down_revision = "20260624_0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # --- categories ---
    op.add_column("categories", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE categories SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("categories", "cafe_id", nullable=False)
    op.create_index("ix_categories_cafe_id", "categories", ["cafe_id"])
    op.create_foreign_key("fk_categories_cafe_id", "categories", "cafes", ["cafe_id"], ["id"])
    op.drop_constraint("uq_categories_name_en", "categories", type_="unique")
    op.create_unique_constraint("uq_categories_cafe_name_en", "categories", ["cafe_id", "name_en"])

    # --- menu_items ---
    op.add_column("menu_items", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE menu_items SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("menu_items", "cafe_id", nullable=False)
    op.create_index("ix_menu_items_cafe_id", "menu_items", ["cafe_id"])
    op.create_foreign_key("fk_menu_items_cafe_id", "menu_items", "cafes", ["cafe_id"], ["id"])

    # --- tables ---
    op.add_column("tables", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE tables SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("tables", "cafe_id", nullable=False)
    op.create_index("ix_tables_cafe_id", "tables", ["cafe_id"])
    op.create_foreign_key("fk_tables_cafe_id", "tables", "cafes", ["cafe_id"], ["id"])
    op.drop_constraint("uq_tables_name", "tables", type_="unique")
    op.create_unique_constraint("uq_tables_cafe_name", "tables", ["cafe_id", "name"])

    # --- inventory ---
    op.add_column("inventory", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE inventory SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("inventory", "cafe_id", nullable=False)
    op.create_index("ix_inventory_cafe_id", "inventory", ["cafe_id"])
    op.create_foreign_key("fk_inventory_cafe_id", "inventory", "cafes", ["cafe_id"], ["id"])


def downgrade() -> None:
    op.drop_constraint("fk_inventory_cafe_id", "inventory", type_="foreignkey")
    op.drop_index("ix_inventory_cafe_id", table_name="inventory")
    op.drop_column("inventory", "cafe_id")

    op.drop_constraint("uq_tables_cafe_name", "tables", type_="unique")
    op.create_unique_constraint("uq_tables_name", "tables", ["name"])
    op.drop_constraint("fk_tables_cafe_id", "tables", type_="foreignkey")
    op.drop_index("ix_tables_cafe_id", table_name="tables")
    op.drop_column("tables", "cafe_id")

    op.drop_constraint("fk_menu_items_cafe_id", "menu_items", type_="foreignkey")
    op.drop_index("ix_menu_items_cafe_id", table_name="menu_items")
    op.drop_column("menu_items", "cafe_id")

    op.drop_constraint("uq_categories_cafe_name_en", "categories", type_="unique")
    op.create_unique_constraint("uq_categories_name_en", "categories", ["name_en"])
    op.drop_constraint("fk_categories_cafe_id", "categories", type_="foreignkey")
    op.drop_index("ix_categories_cafe_id", table_name="categories")
    op.drop_column("categories", "cafe_id")
