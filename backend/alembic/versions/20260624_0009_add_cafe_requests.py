"""add cafe requests

Revision ID: 20260624_0009
Revises: 20260624_0008
Create Date: 2026-06-24
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "20260624_0009"
down_revision = "20260624_0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""DO $$ BEGIN CREATE TYPE cafe_request_status AS ENUM ('pending', 'approved', 'rejected'); EXCEPTION WHEN duplicate_object THEN null; END $$;""")
    op.create_table(
        "cafe_requests",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("cafe_name", sa.String(100), nullable=False),
        sa.Column("owner_name", sa.String(100), nullable=False),
        sa.Column("owner_email", sa.String(255), nullable=False),
        sa.Column("owner_phone", sa.String(15), nullable=True),
        sa.Column("notes", sa.String(1000), nullable=True),
        sa.Column("status", postgresql.ENUM("pending", "approved", "rejected", name="cafe_request_status", create_type=False), nullable=False, server_default="pending"),
        sa.Column("reviewed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_cafe_requests_owner_email", "cafe_requests", ["owner_email"])
    op.create_index("ix_cafe_requests_status", "cafe_requests", ["status"])


def downgrade() -> None:
    op.drop_index("ix_cafe_requests_status", table_name="cafe_requests")
    op.drop_index("ix_cafe_requests_owner_email", table_name="cafe_requests")
    op.drop_table("cafe_requests")
    op.execute("DROP TYPE IF EXISTS cafe_request_status")

