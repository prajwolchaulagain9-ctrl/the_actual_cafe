"""drop unique constraint on user email

Revision ID: 20260701_0016
Revises: 20260701_0015
Create Date: 2026-07-01
"""
from alembic import op
import sqlalchemy as sa


revision = "20260701_0016"
down_revision = "20260701_0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("users_email_key", "users", type_="unique")
    op.create_index("ix_users_email", "users", ["email"])


def downgrade() -> None:
    op.drop_index("ix_users_email", table_name="users")
    op.create_unique_constraint("users_email_key", "users", ["email"])
