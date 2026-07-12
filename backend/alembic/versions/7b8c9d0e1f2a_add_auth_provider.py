"""add auth_provider to users

Revision ID: 7b8c9d0e1f2a
Revises: 1d4c9f7a2e11
Create Date: 2026-07-12 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '7b8c9d0e1f2a'
down_revision = '1d4c9f7a2e11'
branch_labels = None
depends_on = None

def upgrade():
    # add auth_provider with default 'local'
    op.add_column('users', sa.Column('auth_provider', sa.String(), server_default='local', nullable=False))
    # make hashed_password nullable
    op.alter_column('users', 'hashed_password', existing_type=sa.String(), nullable=True)

def downgrade():
    # revert hashed_password nullable
    op.alter_column('users', 'hashed_password', existing_type=sa.String(), nullable=False)
    # drop auth_provider
    op.drop_column('users', 'auth_provider')
