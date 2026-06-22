"""qr streaks — drop reservations, add qr_scan_events / customer_streaks / streak_milestones

Revision ID: 20260620_0004
Revises: 20260619_0003
Create Date: 2026-06-20
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20260620_0004"
down_revision = "20260619_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()

    # Drop reservations table + enum
    op.drop_table("reservations")
    sa.Enum(name="reservation_status").drop(bind, checkfirst=True)

    # qr_scan_events
    op.create_table(
        "qr_scan_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("customer_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("table_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tables.id"), nullable=True),
        sa.Column("session_id", sa.String(128), nullable=True),
        sa.Column("qr_token", sa.String(32), nullable=True),
        sa.Column("scanned_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_qr_scan_events_customer_scanned", "qr_scan_events", ["customer_user_id", "scanned_at"])
    op.create_index("ix_qr_scan_events_table_id", "qr_scan_events", ["table_id"])

    # customer_streaks
    op.create_table(
        "customer_streaks",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("customer_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False, unique=True),
        sa.Column("current_streak", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_scan_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("longest_streak", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_check_ins", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_customer_streaks_customer_user_id", "customer_streaks", ["customer_user_id"])

    # streak_milestones
    op.create_table(
        "streak_milestones",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("day_number", sa.Integer(), nullable=False),
        sa.Column("points_reward", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("reset_after", sa.Integer(), nullable=False, server_default="7"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("day_number", name="uq_streak_milestones_day"),
    )


def downgrade() -> None:
    op.drop_table("streak_milestones")
    op.drop_index("ix_customer_streaks_customer_user_id", table_name="customer_streaks")
    op.drop_table("customer_streaks")
    op.drop_index("ix_qr_scan_events_table_id", table_name="qr_scan_events")
    op.drop_index("ix_qr_scan_events_customer_scanned", table_name="qr_scan_events")
    op.drop_table("qr_scan_events")
