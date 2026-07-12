
"""add staff_id to users

Revision ID: 20260712_0027
Revises: 20260712_0026
Create Date: 2026-07-12
"""
from alembic import op
import sqlalchemy as sa


revision = "20260712_0027"
down_revision = "20260712_0026"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("staff_id", sa.String(length=20), nullable=True),
    )
    op.create_index(
        "ix_users_cafe_id_staff_id",
        "users",
        ["cafe_id", "staff_id"],
        unique=True,
        postgresql_where=sa.text("staff_id IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index("ix_users_cafe_id_staff_id", table_name="users")
    op.drop_column("users", "staff_id")
