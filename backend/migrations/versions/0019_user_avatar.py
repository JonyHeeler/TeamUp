import sqlalchemy as sa
from alembic import op

revision = "0019_user_avatar"
down_revision = "0018_admin_console"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Store avatar choices while leaving existing users eligible to choose."""
    op.add_column("users", sa.Column("avatar_id", sa.String(64)))


def downgrade() -> None:
    """Remove the stored avatar choice."""
    op.drop_column("users", "avatar_id")
