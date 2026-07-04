"""add customer theme to cafe settings

Revision ID: 20260704_0020
Revises: 20260703_0019
Create Date: 2026-07-04
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20260704_0020"
down_revision = "20260703_0019"
branch_labels = None
depends_on = None

DEFAULT_THEME_SQL = """'{"preset":"classic","font":"fraunces-satoshi","layout":"hero-grid","primary":"#92400E","accent":"#F59E0B","background":"#FFFBF3"}'::jsonb"""


def upgrade() -> None:
    op.add_column(
        "cafe_settings",
        sa.Column(
            "customer_theme",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text(DEFAULT_THEME_SQL),
        ),
    )
    op.alter_column("cafe_settings", "customer_theme", server_default=None)


def downgrade() -> None:
    op.drop_column("cafe_settings", "customer_theme")