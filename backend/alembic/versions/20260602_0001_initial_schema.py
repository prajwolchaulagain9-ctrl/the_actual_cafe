"""initial SwadSync schema

Revision ID: 20260602_0001
Revises:
Create Date: 2026-06-02
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20260602_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    user_role = sa.Enum("admin", "staff", name="user_role")
    table_status = sa.Enum("available", "occupied", "reserved", "cleaning", name="table_status")
    order_status = sa.Enum("pending", "confirmed", "preparing", "ready", "served", "billed", "cancelled", name="order_status")
    order_type = sa.Enum("dine_in", "takeaway", name="order_type")
    payment_method = sa.Enum("cash", "card", "esewa", "khalti", "khata", name="payment_method")
    payment_status = sa.Enum("unpaid", "paid", "partial", name="payment_status")
    order_item_status = sa.Enum("pending", "preparing", "ready", "served", name="order_item_status")
    khata_transaction_type = sa.Enum("charge", "payment", "adjustment", name="khata_transaction_type")
    discount_type = sa.Enum("percentage", "flat", name="discount_type")
    audit_status = sa.Enum("success", "failure", name="audit_status")

    for enum in (
        user_role,
        table_status,
        order_status,
        order_type,
        payment_method,
        payment_status,
        order_item_status,
        khata_transaction_type,
        discount_type,
        audit_status,
    ):
        enum.create(op.get_bind(), checkfirst=True)

    user_role = postgresql.ENUM("admin", "staff", name="user_role", create_type=False)
    table_status = postgresql.ENUM("available", "occupied", "reserved", "cleaning", name="table_status", create_type=False)
    order_status = postgresql.ENUM("pending", "confirmed", "preparing", "ready", "served", "billed", "cancelled", name="order_status", create_type=False)
    order_type = postgresql.ENUM("dine_in", "takeaway", name="order_type", create_type=False)
    payment_method = postgresql.ENUM("cash", "card", "esewa", "khalti", "khata", name="payment_method", create_type=False)
    payment_status = postgresql.ENUM("unpaid", "paid", "partial", name="payment_status", create_type=False)
    order_item_status = postgresql.ENUM("pending", "preparing", "ready", "served", name="order_item_status", create_type=False)
    khata_transaction_type = postgresql.ENUM("charge", "payment", "adjustment", name="khata_transaction_type", create_type=False)
    discount_type = postgresql.ENUM("percentage", "flat", name="discount_type", create_type=False)
    audit_status = postgresql.ENUM("success", "failure", name="audit_status", create_type=False)

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", user_role, nullable=False),
        sa.Column("phone", sa.String(length=10), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("failed_login_attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("password_changed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "password_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_password_history_user_id", "password_history", ["user_id"])

    op.create_table(
        "categories",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name_en", sa.String(length=100), nullable=False),
        sa.Column("name_ne", sa.String(length=100), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "tables",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("floor", sa.String(length=50), nullable=True),
        sa.Column("status", table_status, nullable=False, server_default="available"),
        sa.Column("qr_token", sa.String(length=32), nullable=False),
        sa.Column("qr_code_url", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("capacity > 0", name="ck_tables_capacity_positive"),
    )
    op.create_index("ix_tables_qr_token", "tables", ["qr_token"], unique=True)

    op.create_table(
        "customers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=True),
        sa.Column("phone", sa.String(length=10), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("khata_balance", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("total_visits", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_spent", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_customers_phone", "customers", ["phone"], unique=True)

    op.create_table(
        "inventory",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("unit", sa.String(length=30), nullable=False),
        sa.Column("current_stock", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("min_threshold", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("cost_per_unit", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "cafe_settings",
        sa.Column("id", sa.Integer(), primary_key=True, server_default="1"),
        sa.Column("cafe_name", sa.String(length=100), nullable=False),
        sa.Column("cafe_name_ne", sa.String(length=100), nullable=True),
        sa.Column("address", sa.String(length=255), nullable=True),
        sa.Column("phone", sa.String(length=10), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("pan_number", sa.Text(), nullable=True),
        sa.Column("vat_percentage", sa.Numeric(5, 2), nullable=False, server_default="13.00"),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="NPR"),
        sa.Column("receipt_footer_en", sa.String(length=500), nullable=True),
        sa.Column("receipt_footer_ne", sa.String(length=500), nullable=True),
        sa.Column("logo_url", sa.String(length=500), nullable=True),
        sa.Column("timezone", sa.String(length=50), nullable=False, server_default="Asia/Kathmandu"),
        sa.Column("esewa_id", sa.Text(), nullable=True),
        sa.Column("khalti_public_key", sa.Text(), nullable=True),
        sa.CheckConstraint("id = 1", name="ck_cafe_settings_single_row"),
        sa.CheckConstraint("vat_percentage >= 0 AND vat_percentage <= 100", name="ck_cafe_settings_vat_range"),
    )

    op.create_table(
        "discounts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("type", discount_type, nullable=False),
        sa.Column("value", sa.Numeric(10, 2), nullable=False),
        sa.Column("min_order", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("max_uses", sa.Integer(), nullable=True),
        sa.Column("uses_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("valid_from", sa.DateTime(timezone=True), nullable=False),
        sa.Column("valid_to", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_index("ix_discounts_code", "discounts", ["code"], unique=True)

    op.create_table(
        "menu_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("category_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("categories.id"), nullable=False),
        sa.Column("name_en", sa.String(length=100), nullable=False),
        sa.Column("name_ne", sa.String(length=100), nullable=False),
        sa.Column("description_en", sa.String(length=500), nullable=True),
        sa.Column("description_ne", sa.String(length=500), nullable=True),
        sa.Column("price", sa.Numeric(10, 2), nullable=False),
        sa.Column("image_url", sa.String(length=500), nullable=True),
        sa.Column("image_public_id", sa.String(length=255), nullable=True),
        sa.Column("is_available", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("preparation_time_mins", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.CheckConstraint("price >= 0.01 AND price <= 99999.99", name="ck_menu_items_price_range"),
        sa.CheckConstraint("preparation_time_mins >= 0", name="ck_menu_items_prep_nonnegative"),
    )
    op.create_index("ix_menu_items_category_id", "menu_items", ["category_id"])

    op.create_table(
        "orders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("table_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tables.id"), nullable=True),
        sa.Column("waiter_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("customer_session_id", sa.String(length=128), nullable=True),
        sa.Column("status", order_status, nullable=False, server_default="pending"),
        sa.Column("order_type", order_type, nullable=False),
        sa.Column("subtotal", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("vat_amount", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("discount_amount", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("grand_total", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("payment_method", payment_method, nullable=True),
        sa.Column("payment_status", payment_status, nullable=False, server_default="unpaid"),
        sa.Column("notes", sa.String(length=500), nullable=True),
        sa.Column("kitchen_notes", sa.String(length=500), nullable=True),
        sa.Column("discount_code", postgresql.UUID(as_uuid=True), sa.ForeignKey("discounts.id"), nullable=True),
        sa.Column("bill_number", sa.String(length=20), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("billed_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("subtotal >= 0", name="ck_orders_subtotal_nonnegative"),
        sa.CheckConstraint("vat_amount >= 0", name="ck_orders_vat_nonnegative"),
        sa.CheckConstraint("discount_amount >= 0", name="ck_orders_discount_nonnegative"),
        sa.CheckConstraint("grand_total >= 0", name="ck_orders_grand_total_nonnegative"),
    )
    op.create_index("ix_orders_table_id", "orders", ["table_id"])
    op.create_index("ix_orders_waiter_id", "orders", ["waiter_id"])
    op.create_index("ix_orders_customer_session_id", "orders", ["customer_session_id"])
    op.create_index("ix_orders_bill_number", "orders", ["bill_number"], unique=True)
    op.create_index("ix_orders_created_status", "orders", ["created_at", "status"])

    op.create_table(
        "order_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("menu_item_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("menu_items.id"), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("subtotal", sa.Numeric(10, 2), nullable=False),
        sa.Column("special_instructions", sa.String(length=200), nullable=True),
        sa.Column("status", order_item_status, nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("quantity >= 1 AND quantity <= 99", name="ck_order_items_quantity_range"),
        sa.CheckConstraint("unit_price >= 0.01", name="ck_order_items_unit_price_positive"),
        sa.CheckConstraint("subtotal >= 0.01", name="ck_order_items_subtotal_positive"),
    )
    op.create_index("ix_order_items_order_id", "order_items", ["order_id"])

    op.create_table(
        "kot",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("printed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("acknowledged_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_kot_order_id", "kot", ["order_id"])

    op.create_table(
        "khata_transactions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id"), nullable=False),
        sa.Column("type", khata_transaction_type, nullable=False),
        sa.Column("amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column("staff_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount >= 0.01", name="ck_khata_transactions_amount_positive"),
    )
    op.create_index("ix_khata_transactions_customer_id", "khata_transactions", ["customer_id"])

    op.create_table(
        "menu_item_inventory",
        sa.Column("menu_item_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("menu_items.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("inventory_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("inventory.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("quantity_used", sa.Numeric(10, 2), nullable=False),
        sa.CheckConstraint("quantity_used > 0", name="ck_menu_item_inventory_quantity_positive"),
    )

    op.create_table(
        "audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("actor_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("actor_role", sa.String(length=20), nullable=True),
        sa.Column("actor_ip", sa.String(length=64), nullable=True),
        sa.Column("actor_user_agent", sa.String(length=255), nullable=True),
        sa.Column("action", sa.String(length=100), nullable=False),
        sa.Column("resource_type", sa.String(length=100), nullable=True),
        sa.Column("resource_id", sa.String(length=100), nullable=True),
        sa.Column("old_value", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("new_value", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("status", audit_status, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_audit_logs_actor_id", "audit_logs", ["actor_id"])
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"])
    op.create_index("ix_audit_logs_created_action", "audit_logs", ["created_at", "action"])


def downgrade() -> None:
    for table in (
        "audit_logs",
        "menu_item_inventory",
        "khata_transactions",
        "kot",
        "order_items",
        "orders",
        "menu_items",
        "discounts",
        "cafe_settings",
        "inventory",
        "customers",
        "tables",
        "categories",
        "password_history",
        "users",
    ):
        op.drop_table(table)
    for enum_name in (
        "audit_status",
        "discount_type",
        "khata_transaction_type",
        "order_item_status",
        "payment_status",
        "payment_method",
        "order_type",
        "order_status",
        "table_status",
        "user_role",
    ):
        sa.Enum(name=enum_name).drop(op.get_bind(), checkfirst=True)
