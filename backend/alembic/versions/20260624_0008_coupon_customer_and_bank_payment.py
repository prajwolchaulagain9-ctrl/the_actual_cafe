"""add customer coupons and bank payment method

Revision ID: 20260624_0008
Revises: 20260623_0007
Create Date: 2026-06-24
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "20260624_0008"
down_revision = "20260623_0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'bank'")
    op.add_column("discounts", sa.Column("customer_user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_index("ix_discounts_customer_user_id", "discounts", ["customer_user_id"])
    op.create_foreign_key("fk_discounts_customer_user_id", "discounts", "users", ["customer_user_id"], ["id"])


def downgrade() -> None:
    op.drop_constraint("fk_discounts_customer_user_id", "discounts", type_="foreignkey")
    op.drop_index("ix_discounts_customer_user_id", table_name="discounts")
    op.drop_column("discounts", "customer_user_id")
    op.execute("ALTER TYPE payment_method RENAME TO payment_method_old")
    op.execute("CREATE TYPE payment_method AS ENUM('cash','card','esewa','khalti','khata')")
    op.execute("ALTER TABLE orders ALTER COLUMN payment_method TYPE payment_method USING payment_method::text::payment_method")
    op.execute("DROP TYPE payment_method_old")
