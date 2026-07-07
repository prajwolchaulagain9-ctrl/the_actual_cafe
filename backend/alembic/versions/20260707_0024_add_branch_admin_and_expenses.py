"""add branch_admin and expenses

Revision ID: 20260707_0024
Revises: 20260706_0023
Create Date: 2026-07-07
"""
from alembic import op
import sqlalchemy as sa


revision = "20260707_0024"
down_revision = "20260706_0023"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE user_role RENAME TO user_role_old")
    op.execute("CREATE TYPE user_role AS ENUM('platform_admin','cafe_owner','branch_admin','admin','staff','waiter','kitchen_staff','cashier','customer')")
    op.execute("ALTER TABLE users ALTER COLUMN role TYPE user_role USING role::text::user_role")
    op.execute("DROP TYPE user_role_old")

    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'expense_category') THEN
                CREATE TYPE expense_category AS ENUM(
                    'ingredients',
                    'utilities',
                    'rent',
                    'salaries',
                    'delivery',
                    'repairs',
                    'marketing',
                    'miscellaneous'
                );
            END IF;
        END $$;
        """
    )
    op.create_table(
        'expenses',
        sa.Column('id', sa.dialects.postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('cafe_id', sa.dialects.postgresql.UUID(as_uuid=True), sa.ForeignKey('cafes.id'), nullable=False),
        sa.Column('category', sa.dialects.postgresql.ENUM('ingredients', 'utilities', 'rent', 'salaries', 'delivery', 'repairs', 'marketing', 'miscellaneous', name='expense_category', create_type=False), nullable=False),
        sa.Column('amount', sa.Numeric(10, 2), nullable=False),
        sa.Column('description', sa.String(length=500), nullable=True),
        sa.Column('vendor_name', sa.String(length=100), nullable=True),
        sa.Column('payment_method', sa.String(length=30), nullable=True),
        sa.Column('attachment_url', sa.String(length=500), nullable=True),
        sa.Column('expense_date', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('created_by', sa.dialects.postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.CheckConstraint('amount >= 0.01', name='ck_expenses_amount_positive'),
    )
    op.create_index('ix_expenses_cafe_id', 'expenses', ['cafe_id'])
    op.create_index('ix_expenses_category', 'expenses', ['category'])
    op.create_index('ix_expenses_expense_date', 'expenses', ['expense_date'])
    op.create_index('ix_expenses_cafe_date', 'expenses', ['cafe_id', 'expense_date'])


def downgrade() -> None:
    op.drop_index('ix_expenses_cafe_date', table_name='expenses')
    op.drop_index('ix_expenses_expense_date', table_name='expenses')
    op.drop_index('ix_expenses_category', table_name='expenses')
    op.drop_index('ix_expenses_cafe_id', table_name='expenses')
    op.drop_table('expenses')
    op.execute("DROP TYPE IF EXISTS expense_category")
    op.execute("ALTER TYPE user_role RENAME TO user_role_old")
    op.execute("CREATE TYPE user_role AS ENUM('platform_admin','cafe_owner','admin','staff','waiter','kitchen_staff','cashier','customer')")
    op.execute("ALTER TABLE users ALTER COLUMN role TYPE user_role USING role::text::user_role")
    op.execute("DROP TYPE user_role_old")

