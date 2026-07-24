"""add allow_translation to cafes

Revision ID: 20260724_0032
Revises: 20260723_0031
Create Date: 2026-07-24

Smart backfill: any cafe that already has rows in menu_translations is
assumed to have been using the feature before this toggle existed, so it
is migrated to allow_translation = TRUE rather than silently cutting it off.
All other cafes default to FALSE.
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy import text

revision = "20260724_0032"
down_revision = "20260723_0031"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Add the column as nullable first so we can compute the backfill value.
    op.add_column(
        "cafes",
        sa.Column("allow_translation", sa.Boolean(), nullable=True),
    )

    # 2. Backfill: True for cafes that already have translation rows, False otherwise.
    op.execute(
        text(
            """
            UPDATE cafes
            SET allow_translation = (
                EXISTS (
                    SELECT 1
                    FROM menu_translations mt
                    JOIN menu_items mi ON mi.id = mt.entity_id AND mt.entity_type = 'menu_item'
                    WHERE mi.cafe_id = cafes.id
                    UNION ALL
                    SELECT 1
                    FROM menu_translations mt
                    JOIN categories cat ON cat.id = mt.entity_id AND mt.entity_type = 'category'
                    WHERE cat.cafe_id = cafes.id
                )
            )
            """
        )
    )

    # 3. Now make it NOT NULL with a server default of false.
    op.alter_column(
        "cafes",
        "allow_translation",
        nullable=False,
        server_default=sa.text("false"),
    )


def downgrade() -> None:
    op.drop_column("cafes", "allow_translation")
