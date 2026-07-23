"""add menu_translations table and enabled_locales to cafe_settings

Revision ID: 20260722_0030
Revises: 20260720_0029
Create Date: 2026-07-22
"""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
from alembic import op

revision = "20260722_0030"
down_revision = "20260720_0029"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "menu_translations",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("entity_type", sa.String(20), nullable=False),
        sa.Column("entity_id", UUID(as_uuid=True), nullable=False),
        sa.Column("locale", sa.String(10), nullable=False),
        sa.Column("field", sa.String(20), nullable=False),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column("source", sa.String(20), nullable=False, server_default="google_translate"),
        sa.Column("source_hash", sa.String(64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("entity_type", "entity_id", "locale", "field", name="uq_menu_translations_entity_locale_field"),
    )
    op.create_index("ix_menu_translations_entity_id", "menu_translations", ["entity_id"])
    op.create_index("ix_menu_translations_locale", "menu_translations", ["locale"])

    op.add_column("cafe_settings", sa.Column("enabled_locales", JSONB, nullable=False, server_default='["en","ne"]'))


def downgrade() -> None:
    op.drop_column("cafe_settings", "enabled_locales")
    op.drop_index("ix_menu_translations_locale", table_name="menu_translations")
    op.drop_index("ix_menu_translations_entity_id", table_name="menu_translations")
    op.drop_table("menu_translations")
