"""add admin fields and changelog

Revision ID: e5f2a8b31c74
Revises: d4e9f12a8b01
Create Date: 2026-03-16 12:00:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "e5f2a8b31c74"
down_revision: Union[str, None] = "d4e9f12a8b01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("legal_sections", sa.Column("amended_on", sa.DateTime(timezone=True), nullable=True))
    op.add_column("legal_sections", sa.Column("is_repealed", sa.Boolean(), server_default="false", nullable=False))
    op.add_column("legal_sections", sa.Column("repealed_on", sa.DateTime(timezone=True), nullable=True))
    op.add_column("legal_sections", sa.Column("superseded_by", sa.String(100), nullable=True))
    op.add_column("legal_sections", sa.Column("amendment_notes", sa.Text(), nullable=True))

    op.execute("""
        CREATE TABLE section_changelogs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            section_id UUID REFERENCES legal_sections(id) ON DELETE SET NULL,
            law_code VARCHAR(50) NOT NULL,
            section_number VARCHAR(50) NOT NULL,
            action VARCHAR(20) NOT NULL,
            changes JSONB,
            reason TEXT,
            changed_by VARCHAR(100) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
    """)
    op.execute("CREATE INDEX ix_section_changelogs_section_id ON section_changelogs (section_id);")
    op.execute("CREATE INDEX ix_section_changelogs_law_code ON section_changelogs (law_code);")
    op.execute("CREATE INDEX ix_section_changelogs_created_at ON section_changelogs (created_at DESC);")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS section_changelogs;")
    op.drop_column("legal_sections", "amendment_notes")
    op.drop_column("legal_sections", "superseded_by")
    op.drop_column("legal_sections", "repealed_on")
    op.drop_column("legal_sections", "is_repealed")
    op.drop_column("legal_sections", "amended_on")
