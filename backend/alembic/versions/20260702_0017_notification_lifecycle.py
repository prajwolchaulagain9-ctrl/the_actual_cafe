"""add notification lifecycle tracking

Revision ID: 20260702_0017
Revises: 20260701_0016
Create Date: 2026-07-02
"""
from alembic import op
import sqlalchemy as sa

revision = "20260702_0017"
down_revision = "20260701_0016"
branch_labels = None
depends_on = None

notification_status = sa.Enum("pending", "delivered", "acknowledged", name="notification_status")


def upgrade() -> None:
    bind = op.get_bind()
    notification_status.create(bind, checkfirst=True)
    op.add_column(
        "notifications",
        sa.Column("status", notification_status, nullable=False, server_default="pending"),
    )
    op.add_column(
        "notifications",
        sa.Column("delivered_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "notifications",
        sa.Column("acknowledged_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "notifications",
        sa.Column("escalated", sa.Boolean(), nullable=False, server_default="false"),
    )
    op.add_column(
        "notifications",
        sa.Column("delivery_attempts", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "notifications",
        sa.Column("last_delivery_attempt_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_notifications_status", "notifications", ["status"])
    op.create_index("ix_notifications_status_role", "notifications", ["status", "recipient_role"])
    op.create_index(
        "ix_notifications_unacked_role",
        "notifications",
        ["recipient_role", "acknowledged_at"],
        postgresql_where=sa.text("acknowledged_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_index("ix_notifications_unacked_role", table_name="notifications")
    op.drop_index("ix_notifications_status_role", table_name="notifications")
    op.drop_index("ix_notifications_status", table_name="notifications")
    op.drop_column("notifications", "last_delivery_attempt_at")
    op.drop_column("notifications", "delivery_attempts")
    op.drop_column("notifications", "escalated")
    op.drop_column("notifications", "acknowledged_at")
    op.drop_column("notifications", "delivered_at")
    op.drop_column("notifications", "status")
    bind = op.get_bind()
    notification_status.drop(bind, checkfirst=True)
