"""make device_token user_id nullable for guest users

Revision ID: 533b12c3fd07
Revises: f6a3b9d42e85
Create Date: 2026-03-22 16:16:34.801031
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '533b12c3fd07'
down_revision: Union[str, None] = 'f6a3b9d42e85'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column('device_tokens', 'user_id',
               existing_type=sa.UUID(),
               nullable=True)
    op.drop_constraint('device_tokens_user_id_fkey', 'device_tokens', type_='foreignkey')
    op.create_foreign_key('device_tokens_user_id_fkey', 'device_tokens', 'users', ['user_id'], ['id'], ondelete='SET NULL')


def downgrade() -> None:
    op.drop_constraint('device_tokens_user_id_fkey', 'device_tokens', type_='foreignkey')
    op.create_foreign_key('device_tokens_user_id_fkey', 'device_tokens', 'users', ['user_id'], ['id'], ondelete='CASCADE')
    op.alter_column('device_tokens', 'user_id',
               existing_type=sa.UUID(),
               nullable=False)
