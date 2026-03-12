"""add section_translations table

Revision ID: c7a1e3f50b92
Revises: b3f8a2c91d04
Create Date: 2026-03-10 12:00:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "c7a1e3f50b92"
down_revision: Union[str, None] = "b3f8a2c91d04"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE section_translations (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            section_id UUID NOT NULL REFERENCES legal_sections(id) ON DELETE CASCADE,
            language VARCHAR(10) NOT NULL,
            title VARCHAR(500) NOT NULL,
            simplified_text TEXT,
            chapter VARCHAR(255),
            CONSTRAINT uq_section_language UNIQUE (section_id, language)
        );
    """)
    op.execute("""
        CREATE INDEX ix_section_translations_section_language
        ON section_translations (section_id, language);
    """)


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS section_translations;")
