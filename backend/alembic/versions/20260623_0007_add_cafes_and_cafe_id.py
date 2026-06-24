"""add cafes table and cafe_id to users

Revision ID: 20260623_0007
Revises: 20260623_0006
Create Date: 2026-06-23
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


revision = "20260623_0007"
down_revision = "20260623_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "cafes",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.Column("admin_login_token", sa.String(64), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.func.now()),
    )
    op.create_index("ix_cafes_slug", "cafes", ["slug"], unique=True)
    op.create_index("ix_cafes_admin_login_token", "cafes", ["admin_login_token"], unique=True)

    op.add_column("users", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))
    op.create_index("ix_users_cafe_id", "users", ["cafe_id"])
    op.create_foreign_key("fk_users_cafe_id", "users", "cafes", ["cafe_id"], ["id"])


def downgrade() -> None:
    op.drop_constraint("fk_users_cafe_id", "users", type_="foreignkey")
    op.drop_index("ix_users_cafe_id", table_name="users")
    op.drop_column("users", "cafe_id")

    op.drop_index("ix_cafes_admin_login_token", table_name="cafes")
    op.drop_index("ix_cafes_slug", table_name="cafes")
    op.drop_table("cafes")
