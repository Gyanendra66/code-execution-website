"""create submissions table

Revision ID: 0001
Revises:
Create Date: 2026-05-19
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


SUBMISSION_STATUSES = ("success", "failed", "timeout", "error")


def upgrade() -> None:
    # pgcrypto provides gen_random_uuid() — must exist before table creation.
    op.execute('CREATE EXTENSION IF NOT EXISTS "pgcrypto"')

    # Idempotent CREATE TYPE — Alembic's checkfirst can race with the column
    # definition's implicit type-create in some asyncpg paths.
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_type WHERE typname = 'submission_status'
            ) THEN
                CREATE TYPE submission_status AS ENUM ('success','failed','timeout','error');
            END IF;
        END
        $$;
        """
    )

    op.create_table(
        "submissions",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("source_code", sa.Text(), nullable=False),
        sa.Column("stdout", sa.Text(), nullable=False, server_default=""),
        sa.Column("stderr", sa.Text(), nullable=False, server_default=""),
        sa.Column(
            "status",
            postgresql.ENUM(
                *SUBMISSION_STATUSES,
                name="submission_status",
                create_type=False,
            ),
            nullable=False,
        ),
        sa.Column("exit_code", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("execution_time_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_index(
        "ix_submissions_created_at",
        "submissions",
        [sa.text("created_at DESC")],
    )


def downgrade() -> None:
    op.drop_index("ix_submissions_created_at", table_name="submissions")
    op.drop_table("submissions")
    op.execute("DROP TYPE IF EXISTS submission_status")
