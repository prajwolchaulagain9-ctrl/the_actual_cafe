"""single cafe baseline

Fresh baseline schema for the single-cafe redesign. The legacy multi-cafe
migrations (cafes table, cafe_id scoping) have been consolidated away. This
builds the full current schema directly from the SQLAlchemy models, so a clean
``alembic upgrade head`` produces the single-cafe database.

Revision ID: 20260617_0001
Revises:
Create Date: 2026-06-17
"""
from alembic import op

import app.models.domain  # noqa: F401  (ensure all models are imported/registered)
from app.models import Base

revision = "20260617_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
