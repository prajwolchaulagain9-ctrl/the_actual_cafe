"""add cafe_id to orders, reviews, customers, discounts

Revision ID: 20260625_0013
Revises: 20260625_0012
Create Date: 2026-06-25
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


revision = "20260625_0013"
down_revision = "20260625_0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # --- orders ---
    op.add_column("orders", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE orders SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("orders", "cafe_id", nullable=False)
    op.create_index("ix_orders_cafe_id", "orders", ["cafe_id"])
    op.create_foreign_key("fk_orders_cafe_id", "orders", "cafes", ["cafe_id"], ["id"])

    # --- reviews ---
    op.add_column("reviews", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE reviews SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("reviews", "cafe_id", nullable=False)
    op.create_index("ix_reviews_cafe_id", "reviews", ["cafe_id"])
    op.create_foreign_key("fk_reviews_cafe_id", "reviews", "cafes", ["cafe_id"], ["id"])

    # --- customers ---
    op.add_column("customers", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE customers SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("customers", "cafe_id", nullable=False)
    op.create_index("ix_customers_cafe_id", "customers", ["cafe_id"])
    op.create_foreign_key("fk_customers_cafe_id", "customers", "cafes", ["cafe_id"], ["id"])

    # --- discounts ---
    op.add_column("discounts", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.execute("UPDATE discounts SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)")
    op.alter_column("discounts", "cafe_id", nullable=False)
    op.create_index("ix_discounts_cafe_id", "discounts", ["cafe_id"])
    op.create_foreign_key("fk_discounts_cafe_id", "discounts", "cafes", ["cafe_id"], ["id"])
    op.execute("ALTER TABLE discounts DROP CONSTRAINT IF EXISTS discounts_code_key")
    op.create_unique_constraint("uq_discounts_cafe_code", "discounts", ["cafe_id", "code"])


def downgrade() -> None:
    op.drop_constraint("uq_discounts_cafe_code", "discounts", type_="unique")
    op.create_unique_constraint("discounts_code_key", "discounts", ["code"])
    op.drop_constraint("fk_discounts_cafe_id", "discounts", type_="foreignkey")
    op.drop_index("ix_discounts_cafe_id", table_name="discounts")
    op.drop_column("discounts", "cafe_id")

    op.drop_constraint("fk_customers_cafe_id", "customers", type_="foreignkey")
    op.drop_index("ix_customers_cafe_id", table_name="customers")
    op.drop_column("customers", "cafe_id")

    op.drop_constraint("fk_reviews_cafe_id", "reviews", type_="foreignkey")
    op.drop_index("ix_reviews_cafe_id", table_name="reviews")
    op.drop_column("reviews", "cafe_id")

    op.drop_constraint("fk_orders_cafe_id", "orders", type_="foreignkey")
    op.drop_index("ix_orders_cafe_id", table_name="orders")
    op.drop_column("orders", "cafe_id")
