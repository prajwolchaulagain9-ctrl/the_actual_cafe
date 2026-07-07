
"""add cafe brands and cafe brand_id

Revision ID: 20260707_0025
Revises: 20260707_0024
Create Date: 2026-07-07
"""
from alembic import op
import sqlalchemy as sa


revision = "20260707_0025"
down_revision = "20260707_0024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'cafe_brands',
        sa.Column('id', sa.dialects.postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('slug', sa.String(length=100), nullable=False, unique=True),
        sa.Column('owner_user_id', sa.dialects.postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
    )
    op.create_index('ix_cafe_brands_slug', 'cafe_brands', ['slug'], unique=True)

    op.add_column('cafes', sa.Column('brand_id', sa.dialects.postgresql.UUID(as_uuid=True), nullable=True))
    op.create_index('ix_cafes_brand_id', 'cafes', ['brand_id'], unique=False)

    op.execute("""
        INSERT INTO cafe_brands (id, name, slug, owner_user_id, is_active, created_at, updated_at)
        SELECT c.id, c.name, c.slug, u.id, true, c.created_at, c.created_at
        FROM cafes c
        LEFT JOIN users u ON u.cafe_id = c.id AND u.role = 'cafe_owner'
    """)
    op.execute('UPDATE cafes SET brand_id = id')
    op.alter_column('cafes', 'brand_id', nullable=False)
    op.create_foreign_key('fk_cafes_brand_id_cafe_brands', 'cafes', 'cafe_brands', ['brand_id'], ['id'])


def downgrade() -> None:
    op.drop_constraint('fk_cafes_brand_id_cafe_brands', 'cafes', type_='foreignkey')
    op.drop_index('ix_cafes_brand_id', table_name='cafes')
    op.drop_column('cafes', 'brand_id')
    op.drop_index('ix_cafe_brands_slug', table_name='cafe_brands')
    op.drop_table('cafe_brands')
