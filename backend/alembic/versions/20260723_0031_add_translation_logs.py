"""add translation_logs table

Revision ID: 20260723_0031
Revises: 20260722_0030
Create Date: 2026-07-23
"""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from alembic import op

revision = "20260723_0031"
down_revision = "20260722_0030"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "translation_logs",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "timestamp",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column("locale", sa.String(10), nullable=False),
        sa.Column("char_count", sa.Integer(), nullable=False),
        sa.Column(
            "source",
            sa.String(30),
            nullable=False,
            server_default="google_translate",
        ),
    )
    op.create_index(
        "ix_translation_logs_timestamp",
        "translation_logs",
        ["timestamp"],
    )


def downgrade() -> None:
    op.drop_index("ix_translation_logs_timestamp", table_name="translation_logs")
    op.drop_table("translation_logs")
