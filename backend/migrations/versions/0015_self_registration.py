import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision = "0015_self_registration"
down_revision = "0014_personal_intents"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column(
        "student_accounts", "verified_at", existing_type=mysql.DATETIME(fsp=6), nullable=True
    )


def downgrade() -> None:
    if op.get_bind().scalar(
        sa.text("SELECT 1 FROM student_accounts WHERE verified_at IS NULL LIMIT 1")
    ):
        raise RuntimeError("The previous schema cannot represent unverified accounts")
    op.alter_column(
        "student_accounts", "verified_at", existing_type=mysql.DATETIME(fsp=6), nullable=False
    )
