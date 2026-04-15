"""add is_admin to users

Revision ID: a7b4c8d53f96
Revises: 533b12c3fd07
Create Date: 2026-03-22 20:00:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "a7b4c8d53f96"
down_revision: str | None = "533b12c3fd07"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("is_admin", sa.Boolean(), nullable=False, server_default=sa.text("false")))


def downgrade() -> None:
    op.drop_column("users", "is_admin")
