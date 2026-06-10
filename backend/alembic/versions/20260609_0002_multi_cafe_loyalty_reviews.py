"""multi cafe loyalty reviews

Revision ID: 20260609_0002
Revises: 20260602_0001
Create Date: 2026-06-09
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import uuid

revision = "20260609_0002"
down_revision = "20260602_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()

    with op.get_context().autocommit_block():
        for value in ("platform_admin", "cafe_owner", "customer"):
            op.execute(sa.text(f"ALTER TYPE user_role ADD VALUE IF NOT EXISTS '{value}'"))

    loyalty_ledger_type = sa.Enum("earn", "redeem", "adjustment", "expire", name="loyalty_ledger_type")
    reward_redemption_status = sa.Enum("pending", "applied", "reversed", name="reward_redemption_status")
    review_status = sa.Enum("pending", "published", "hidden", name="review_status")
    for enum in (loyalty_ledger_type, reward_redemption_status, review_status):
        enum.create(bind, checkfirst=True)

    loyalty_ledger_type_pg = postgresql.ENUM("earn", "redeem", "adjustment", "expire", name="loyalty_ledger_type", create_type=False)
    reward_redemption_status_pg = postgresql.ENUM("pending", "applied", "reversed", name="reward_redemption_status", create_type=False)
    review_status_pg = postgresql.ENUM("pending", "published", "hidden", name="review_status", create_type=False)

    op.create_table(
        "cafes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("slug", sa.String(length=140), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column("address", sa.String(length=255), nullable=True),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("image_url", sa.String(length=500), nullable=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_cafes_slug", "cafes", ["slug"], unique=True)
    op.create_index("ix_cafes_owner_id", "cafes", ["owner_id"])

    default_cafe_id = uuid.uuid4()
    bind.execute(
        sa.text(
            """
            INSERT INTO cafes (id, name, slug, description, is_active, created_at, updated_at)
            VALUES (:id, 'CaféPro Nepal', 'cafepro-nepal', 'Default cafe workspace', true, now(), now())
            ON CONFLICT (slug) DO NOTHING
            """
        ),
        {"id": default_cafe_id},
    )
    default_cafe_id = bind.execute(sa.text("SELECT id FROM cafes WHERE slug = 'cafepro-nepal'")).scalar()

    op.add_column("users", sa.Column("cafe_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_index("ix_users_cafe_id", "users", ["cafe_id"])
    op.create_foreign_key("fk_users_cafe_id_cafes", "users", "cafes", ["cafe_id"], ["id"])
    bind.execute(sa.text("UPDATE users SET cafe_id = :cafe_id WHERE role IN ('staff', 'cafe_owner')"), {"cafe_id": default_cafe_id})

    for table in ("categories", "menu_items", "tables", "customers", "inventory"):
        op.add_column(table, sa.Column("cafe_id", postgresql.UUID(as_uuid=True), nullable=True))
        bind.execute(sa.text(f"UPDATE {table} SET cafe_id = :cafe_id WHERE cafe_id IS NULL"), {"cafe_id": default_cafe_id})
        op.alter_column(table, "cafe_id", nullable=False)
        op.create_index(f"ix_{table}_cafe_id", table, ["cafe_id"])
        op.create_foreign_key(f"fk_{table}_cafe_id_cafes", table, "cafes", ["cafe_id"], ["id"])

    op.create_unique_constraint("uq_categories_cafe_name_en", "categories", ["cafe_id", "name_en"])
    op.create_unique_constraint("uq_tables_cafe_name", "tables", ["cafe_id", "name"])

    op.add_column("customers", sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_index("ix_customers_user_id", "customers", ["user_id"])
    op.create_foreign_key("fk_customers_user_id_users", "customers", "users", ["user_id"], ["id"])
    op.drop_index("ix_customers_phone", table_name="customers")
    op.create_index("ix_customers_phone", "customers", ["phone"], unique=False)
    op.create_unique_constraint("uq_customers_cafe_phone", "customers", ["cafe_id", "phone"])
    op.create_unique_constraint("uq_customers_cafe_user", "customers", ["cafe_id", "user_id"])

    op.add_column("orders", sa.Column("cafe_id", postgresql.UUID(as_uuid=True), nullable=True))
    bind.execute(
        sa.text(
            """
            UPDATE orders
            SET cafe_id = COALESCE((SELECT cafe_id FROM tables WHERE tables.id = orders.table_id), :cafe_id)
            WHERE cafe_id IS NULL
            """
        ),
        {"cafe_id": default_cafe_id},
    )
    op.alter_column("orders", "cafe_id", nullable=False)
    op.create_index("ix_orders_cafe_id", "orders", ["cafe_id"])
    op.create_foreign_key("fk_orders_cafe_id_cafes", "orders", "cafes", ["cafe_id"], ["id"])
    op.add_column("orders", sa.Column("customer_user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("orders", sa.Column("guest_session_id", sa.String(length=128), nullable=True))
    op.add_column("orders", sa.Column("loyalty_discount_amount", sa.Numeric(10, 2), nullable=False, server_default="0.00"))
    op.add_column("orders", sa.Column("loyalty_points_redeemed", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("orders", sa.Column("loyalty_points_earned", sa.Integer(), nullable=False, server_default="0"))
    op.create_index("ix_orders_customer_user_id", "orders", ["customer_user_id"])
    op.create_index("ix_orders_guest_session_id", "orders", ["guest_session_id"])
    op.create_foreign_key("fk_orders_customer_user_id_users", "orders", "users", ["customer_user_id"], ["id"])
    op.create_check_constraint("ck_orders_loyalty_discount_nonnegative", "orders", "loyalty_discount_amount >= 0")
    op.create_check_constraint("ck_orders_loyalty_points_redeemed_nonnegative", "orders", "loyalty_points_redeemed >= 0")
    op.create_check_constraint("ck_orders_loyalty_points_earned_nonnegative", "orders", "loyalty_points_earned >= 0")

    op.add_column("cafe_settings", sa.Column("cafe_id", postgresql.UUID(as_uuid=True), nullable=True))
    bind.execute(sa.text("UPDATE cafe_settings SET cafe_id = :cafe_id WHERE cafe_id IS NULL"), {"cafe_id": default_cafe_id})
    op.alter_column("cafe_settings", "cafe_id", nullable=False)
    op.create_index("ix_cafe_settings_cafe_id", "cafe_settings", ["cafe_id"], unique=True)
    op.create_foreign_key("fk_cafe_settings_cafe_id_cafes", "cafe_settings", "cafes", ["cafe_id"], ["id"])
    op.drop_constraint("ck_cafe_settings_single_row", "cafe_settings", type_="check")
    op.execute("CREATE SEQUENCE IF NOT EXISTS cafe_settings_id_seq OWNED BY cafe_settings.id")
    op.execute("SELECT setval('cafe_settings_id_seq', COALESCE((SELECT MAX(id) FROM cafe_settings), 1), true)")
    op.alter_column("cafe_settings", "id", server_default=sa.text("nextval('cafe_settings_id_seq')"))

    op.add_column("discounts", sa.Column("cafe_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_index("ix_discounts_cafe_id", "discounts", ["cafe_id"])
    op.create_foreign_key("fk_discounts_cafe_id_cafes", "discounts", "cafes", ["cafe_id"], ["id"])

    op.add_column("audit_logs", sa.Column("cafe_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_index("ix_audit_logs_cafe_id", "audit_logs", ["cafe_id"])
    op.create_foreign_key("fk_audit_logs_cafe_id_cafes", "audit_logs", "cafes", ["cafe_id"], ["id"])

    op.create_table(
        "loyalty_rules",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=False, server_default="Platform loyalty"),
        sa.Column("earn_rate", sa.Numeric(8, 4), nullable=False, server_default="0.0100"),
        sa.Column("redeem_rate", sa.Numeric(8, 4), nullable=False, server_default="1.0000"),
        sa.Column("minimum_points", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("max_discount_amount", sa.Numeric(10, 2), nullable=False, server_default="500.00"),
        sa.Column("max_discount_percent", sa.Numeric(5, 2), nullable=False, server_default="20.00"),
        sa.Column("points_expire_days", sa.Integer(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("earn_rate >= 0", name="ck_loyalty_rules_earn_rate_nonnegative"),
        sa.CheckConstraint("redeem_rate >= 0", name="ck_loyalty_rules_redeem_rate_nonnegative"),
        sa.CheckConstraint("minimum_points >= 0", name="ck_loyalty_rules_minimum_points_nonnegative"),
        sa.CheckConstraint("max_discount_amount >= 0", name="ck_loyalty_rules_max_discount_amount_nonnegative"),
        sa.CheckConstraint("max_discount_percent >= 0 AND max_discount_percent <= 100", name="ck_loyalty_rules_max_discount_percent_range"),
    )

    op.create_table(
        "loyalty_ledger",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("cafe_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cafes.id"), nullable=True),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id"), nullable=True),
        sa.Column("type", loyalty_ledger_type_pg, nullable=False),
        sa.Column("points", sa.Integer(), nullable=False),
        sa.Column("amount_npr", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("description", sa.String(length=255), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("points <> 0", name="ck_loyalty_ledger_points_nonzero"),
        sa.CheckConstraint("amount_npr >= 0", name="ck_loyalty_ledger_amount_nonnegative"),
    )
    op.create_index("ix_loyalty_ledger_user_id", "loyalty_ledger", ["user_id"])
    op.create_index("ix_loyalty_ledger_cafe_id", "loyalty_ledger", ["cafe_id"])
    op.create_index("ix_loyalty_ledger_order_id", "loyalty_ledger", ["order_id"])
    op.create_index("ix_loyalty_ledger_user_created", "loyalty_ledger", ["user_id", "created_at"])

    op.create_table(
        "reward_redemptions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("rule_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("loyalty_rules.id"), nullable=True),
        sa.Column("points_used", sa.Integer(), nullable=False),
        sa.Column("discount_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("status", reward_redemption_status_pg, nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("points_used > 0", name="ck_reward_redemptions_points_positive"),
        sa.CheckConstraint("discount_amount >= 0", name="ck_reward_redemptions_discount_nonnegative"),
    )
    op.create_index("ix_reward_redemptions_user_id", "reward_redemptions", ["user_id"])
    op.create_index("ix_reward_redemptions_order_id", "reward_redemptions", ["order_id"])

    op.create_table(
        "reviews",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("cafe_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cafes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id"), nullable=True),
        sa.Column("menu_item_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("menu_items.id"), nullable=True),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("comment", sa.String(length=1000), nullable=False),
        sa.Column("status", review_status_pg, nullable=False, server_default="published"),
        sa.Column("owner_reply", sa.String(length=1000), nullable=True),
        sa.Column("replied_by_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("replied_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("rating >= 1 AND rating <= 5", name="ck_reviews_rating_range"),
    )
    op.create_index("ix_reviews_cafe_id", "reviews", ["cafe_id"])
    op.create_index("ix_reviews_customer_user_id", "reviews", ["customer_user_id"])
    op.create_index("ix_reviews_order_id", "reviews", ["order_id"])
    op.create_index("ix_reviews_menu_item_id", "reviews", ["menu_item_id"])
    op.create_index("ix_reviews_cafe_status_created", "reviews", ["cafe_id", "status", "created_at"])


def downgrade() -> None:
    for table in ("reviews", "reward_redemptions", "loyalty_ledger", "loyalty_rules"):
        op.drop_table(table)

    for name in ("review_status", "reward_redemption_status", "loyalty_ledger_type"):
        sa.Enum(name=name).drop(op.get_bind(), checkfirst=True)

    op.drop_constraint("fk_audit_logs_cafe_id_cafes", "audit_logs", type_="foreignkey")
    op.drop_index("ix_audit_logs_cafe_id", table_name="audit_logs")
    op.drop_column("audit_logs", "cafe_id")

    op.drop_constraint("fk_discounts_cafe_id_cafes", "discounts", type_="foreignkey")
    op.drop_index("ix_discounts_cafe_id", table_name="discounts")
    op.drop_column("discounts", "cafe_id")

    op.drop_constraint("fk_cafe_settings_cafe_id_cafes", "cafe_settings", type_="foreignkey")
    op.drop_index("ix_cafe_settings_cafe_id", table_name="cafe_settings")
    op.drop_column("cafe_settings", "cafe_id")
    op.create_check_constraint("ck_cafe_settings_single_row", "cafe_settings", "id = 1")
    op.execute("DROP SEQUENCE IF EXISTS cafe_settings_id_seq")

    for constraint in (
        "ck_orders_loyalty_points_earned_nonnegative",
        "ck_orders_loyalty_points_redeemed_nonnegative",
        "ck_orders_loyalty_discount_nonnegative",
    ):
        op.drop_constraint(constraint, "orders", type_="check")
    op.drop_constraint("fk_orders_customer_user_id_users", "orders", type_="foreignkey")
    op.drop_constraint("fk_orders_cafe_id_cafes", "orders", type_="foreignkey")
    op.drop_index("ix_orders_guest_session_id", table_name="orders")
    op.drop_index("ix_orders_customer_user_id", table_name="orders")
    op.drop_index("ix_orders_cafe_id", table_name="orders")
    for column in ("loyalty_points_earned", "loyalty_points_redeemed", "loyalty_discount_amount", "guest_session_id", "customer_user_id", "cafe_id"):
        op.drop_column("orders", column)

    op.drop_constraint("uq_customers_cafe_user", "customers", type_="unique")
    op.drop_constraint("uq_customers_cafe_phone", "customers", type_="unique")
    op.drop_constraint("fk_customers_user_id_users", "customers", type_="foreignkey")
    op.drop_index("ix_customers_user_id", table_name="customers")
    op.drop_column("customers", "user_id")

    op.drop_constraint("uq_tables_cafe_name", "tables", type_="unique")
    op.drop_constraint("uq_categories_cafe_name_en", "categories", type_="unique")

    for table in ("inventory", "customers", "tables", "menu_items", "categories"):
        op.drop_constraint(f"fk_{table}_cafe_id_cafes", table, type_="foreignkey")
        op.drop_index(f"ix_{table}_cafe_id", table_name=table)
        op.drop_column(table, "cafe_id")

    op.drop_constraint("fk_users_cafe_id_cafes", "users", type_="foreignkey")
    op.drop_index("ix_users_cafe_id", table_name="users")
    op.drop_column("users", "cafe_id")

    op.drop_index("ix_cafes_owner_id", table_name="cafes")
    op.drop_index("ix_cafes_slug", table_name="cafes")
    op.drop_table("cafes")
