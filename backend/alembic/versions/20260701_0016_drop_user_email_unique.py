"""drop unique constraint on user email

Revision ID: 20260701_0016
Revises: 20260701_0015
Create Date: 2026-07-01
"""
from alembic import op


revision = "20260701_0016"
down_revision = "20260701_0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Existing databases may have already lost this constraint, or may have a
    # different auto-generated name depending on how the baseline was created.
    # Drop any single-column UNIQUE constraint on users.email if it exists, then
    # keep the non-unique lookup index required by the current model.
    op.execute(
        """
        DO $$
        DECLARE
            constraint_name text;
        BEGIN
            FOR constraint_name IN
                SELECT c.conname
                FROM pg_constraint c
                JOIN pg_class t ON t.oid = c.conrelid
                JOIN pg_namespace n ON n.oid = t.relnamespace
                JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
                WHERE n.nspname = current_schema()
                  AND t.relname = 'users'
                  AND c.contype = 'u'
                  AND a.attname = 'email'
                  AND array_length(c.conkey, 1) = 1
            LOOP
                EXECUTE format('ALTER TABLE users DROP CONSTRAINT IF EXISTS %I', constraint_name);
            END LOOP;
        END $$;
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_users_email ON users (email)")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_users_email")
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM pg_constraint c
                JOIN pg_class t ON t.oid = c.conrelid
                JOIN pg_namespace n ON n.oid = t.relnamespace
                WHERE n.nspname = current_schema()
                  AND t.relname = 'users'
                  AND c.conname = 'users_email_key'
            ) THEN
                ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);
            END IF;
        END $$;
        """
    )
