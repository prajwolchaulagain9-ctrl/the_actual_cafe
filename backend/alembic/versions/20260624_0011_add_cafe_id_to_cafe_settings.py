"""add cafe_id to cafe_settings

Revision ID: 20260624_0011
Revises: 20260624_0010
Create Date: 2026-06-24
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


revision = "20260624_0011"
down_revision = "20260624_0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("cafe_settings", sa.Column("cafe_id", UUID(as_uuid=True), nullable=True))

    # Delete duplicate global rows – keep only the first row per cafe (or first cafe)
    op.execute(
        "DELETE FROM cafe_settings WHERE id NOT IN ("
        "  SELECT MIN(id) FROM cafe_settings"
        ")"
    )

    # Backfill to the first cafe
    op.execute(
        "UPDATE cafe_settings SET cafe_id = (SELECT id FROM cafes ORDER BY created_at LIMIT 1)"
    )

    op.alter_column("cafe_settings", "cafe_id", nullable=False)
    op.create_index("ix_cafe_settings_cafe_id", "cafe_settings", ["cafe_id"], unique=True)
    op.create_foreign_key(
        "fk_cafe_settings_cafe_id",
        "cafe_settings", "cafes",
        ["cafe_id"], ["id"],
    )


def downgrade() -> None:
    op.drop_constraint("fk_cafe_settings_cafe_id", "cafe_settings", type_="foreignkey")
    op.drop_index("ix_cafe_settings_cafe_id", table_name="cafe_settings")
    op.drop_column("cafe_settings", "cafe_id")
