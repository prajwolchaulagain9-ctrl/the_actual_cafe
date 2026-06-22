"""otp_codes

Additive migration: creates the otp_codes table used for email verification
and password reset OTP flows (Google SMTP delivery).

Revision ID: 20260619_0003
Revises: 20260618_0002
Create Date: 2026-06-19
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20260619_0003"
down_revision = "20260618_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "otp_codes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("code", sa.String(length=6), nullable=False),
        sa.Column("purpose", sa.String(length=50), nullable=False),
        sa.Column("used", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_otp_codes_email_purpose", "otp_codes", ["email", "purpose"])


def downgrade() -> None:
    op.drop_index("ix_otp_codes_email_purpose", table_name="otp_codes")
    op.drop_table("otp_codes")
