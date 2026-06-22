"""reservations

Additive migration: adds the reservations table + reservation_status enum.
Chains from the single-cafe baseline. Coupons reuse the existing discounts
table (already in the baseline) so they need no schema change.

Revision ID: 20260618_0002
Revises: 20260617_0001
Create Date: 2026-06-18
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20260618_0002"
down_revision = "20260617_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    reservation_status = sa.Enum(
        "pending", "approved", "rejected", "seated", "cancelled", name="reservation_status"
    )
    reservation_status.create(bind, checkfirst=True)

    op.create_table(
        "reservations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("table_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tables.id"), nullable=True),
        sa.Column("customer_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("customer_name", sa.String(length=100), nullable=False),
        sa.Column("customer_phone", sa.String(length=10), nullable=False),
        sa.Column("party_size", sa.Integer(), nullable=False),
        sa.Column("reserved_from", sa.DateTime(timezone=True), nullable=False),
        sa.Column("reserved_until", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "status",
            postgresql.ENUM("pending", "approved", "rejected", "seated", "cancelled", name="reservation_status", create_type=False),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("special_requests", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("party_size >= 1 AND party_size <= 50", name="ck_reservations_party_size_range"),
    )
    op.create_index("ix_reservations_table_id", "reservations", ["table_id"])
    op.create_index("ix_reservations_customer_user_id", "reservations", ["customer_user_id"])
    op.create_index("ix_reservations_reserved_from", "reservations", ["reserved_from"])
    op.create_index("ix_reservations_status_from", "reservations", ["status", "reserved_from"])


def downgrade() -> None:
    op.drop_index("ix_reservations_status_from", table_name="reservations")
    op.drop_index("ix_reservations_reserved_from", table_name="reservations")
    op.drop_index("ix_reservations_customer_user_id", table_name="reservations")
    op.drop_index("ix_reservations_table_id", table_name="reservations")
    op.drop_table("reservations")
    sa.Enum(name="reservation_status").drop(op.get_bind(), checkfirst=True)
