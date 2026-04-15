"""add pgvector embedding column

Revision ID: b3f8a2c91d04
Revises: ea5819881131
Create Date: 2026-03-09 20:00:00.000000
"""
from typing import Sequence, Union
from alembic import op
from sqlalchemy import text

revision: str = "b3f8a2c91d04"
down_revision: Union[str, None] = "ea5819881131"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    vector_available = bind.execute(
        text("SELECT 1 FROM pg_available_extensions WHERE name = 'vector'")
    ).scalar()

    if not vector_available:
        return

    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.execute("ALTER TABLE legal_sections ADD COLUMN embedding vector(1536)")
    op.execute(
        "CREATE INDEX ix_legal_sections_embedding ON legal_sections "
        "USING hnsw (embedding vector_cosine_ops) "
        "WITH (m = 16, ef_construction = 64)"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_legal_sections_embedding")
    op.execute("ALTER TABLE legal_sections DROP COLUMN IF EXISTS embedding")
