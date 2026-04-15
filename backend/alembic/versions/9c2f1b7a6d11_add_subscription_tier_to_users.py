"""add subscription tier to users

Revision ID: 9c2f1b7a6d11
Revises: a7b4c8d53f96
Create Date: 2026-04-15 09:46:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "9c2f1b7a6d11"
down_revision: Union[str, None] = "a7b4c8d53f96"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("subscription_tier", sa.String(length=20), server_default="free", nullable=False),
    )


def downgrade() -> None:
    op.drop_column("users", "subscription_tier")
