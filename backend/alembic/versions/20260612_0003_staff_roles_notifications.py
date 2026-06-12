"""staff roles notifications

Revision ID: 20260612_0003
Revises: 20260609_0002
Create Date: 2026-06-12
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20260612_0003"
down_revision = "20260609_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()

    with op.get_context().autocommit_block():
        for value in ("waiter", "kitchen_staff"):
            op.execute(sa.text(f"ALTER TYPE user_role ADD VALUE IF NOT EXISTS '{value}'"))

    notification_recipient_role = sa.Enum("waiter", "kitchen_staff", "customer", name="notification_recipient_role")
    notification_recipient_role.create(bind, checkfirst=True)
    notification_recipient_role_pg = postgresql.ENUM("waiter", "kitchen_staff", "customer", name="notification_recipient_role", create_type=False)

    bind.execute(sa.text("UPDATE users SET role = 'waiter' WHERE role = 'staff'"))

    op.create_table(
        "notifications",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("cafe_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cafes.id", ondelete="CASCADE"), nullable=True),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=True),
        sa.Column("recipient_role", notification_recipient_role_pg, nullable=True),
        sa.Column("recipient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
        sa.Column("guest_session_id", sa.String(length=128), nullable=True),
        sa.Column("event_type", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("message", sa.String(length=500), nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_notifications_cafe_id", "notifications", ["cafe_id"])
    op.create_index("ix_notifications_order_id", "notifications", ["order_id"])
    op.create_index("ix_notifications_recipient_role", "notifications", ["recipient_role"])
    op.create_index("ix_notifications_recipient_user_id", "notifications", ["recipient_user_id"])
    op.create_index("ix_notifications_guest_session_id", "notifications", ["guest_session_id"])
    op.create_index("ix_notifications_event_type", "notifications", ["event_type"])
    op.create_index("ix_notifications_read_at", "notifications", ["read_at"])
    op.create_index("ix_notifications_created_at", "notifications", ["created_at"])
    op.create_index("ix_notifications_cafe_role_created", "notifications", ["cafe_id", "recipient_role", "created_at"])
    op.create_index("ix_notifications_user_created", "notifications", ["recipient_user_id", "created_at"])
    op.create_index("ix_notifications_guest_created", "notifications", ["guest_session_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_notifications_guest_created", table_name="notifications")
    op.drop_index("ix_notifications_user_created", table_name="notifications")
    op.drop_index("ix_notifications_cafe_role_created", table_name="notifications")
    op.drop_index("ix_notifications_created_at", table_name="notifications")
    op.drop_index("ix_notifications_read_at", table_name="notifications")
    op.drop_index("ix_notifications_event_type", table_name="notifications")
    op.drop_index("ix_notifications_guest_session_id", table_name="notifications")
    op.drop_index("ix_notifications_recipient_user_id", table_name="notifications")
    op.drop_index("ix_notifications_recipient_role", table_name="notifications")
    op.drop_index("ix_notifications_order_id", table_name="notifications")
    op.drop_index("ix_notifications_cafe_id", table_name="notifications")
    op.drop_table("notifications")
    sa.Enum(name="notification_recipient_role").drop(op.get_bind(), checkfirst=True)
