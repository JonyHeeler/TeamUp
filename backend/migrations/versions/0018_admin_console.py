import sqlalchemy as sa
from alembic import op

from app.db.models.base import table_options, utc_type, uuid_type

revision = "0018_admin_console"
down_revision = "0017_competition_names"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "student_accounts",
        sa.Column("is_admin", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    for table in ("profiles", "recruitments"):
        op.add_column(
            table,
            sa.Column("moderation_hidden", sa.Boolean(), nullable=False, server_default=sa.false()),
        )
    op.create_table(
        "admin_audit_events",
        sa.Column("id", uuid_type, primary_key=True),
        sa.Column("actor_id", uuid_type, sa.ForeignKey("users.id")),
        sa.Column("action", sa.String(40), nullable=False),
        sa.Column("target_user_id", uuid_type, sa.ForeignKey("users.id")),
        sa.Column("target_recruitment_id", uuid_type, sa.ForeignKey("recruitments.id")),
        sa.Column("reason", sa.String(250)),
        sa.Column("created_at", utc_type, nullable=False),
        **table_options,
    )
    op.create_index("ix_admin_audit_created", "admin_audit_events", ["created_at", "id"])


def downgrade() -> None:
    op.drop_table("admin_audit_events")
    for table in ("recruitments", "profiles"):
        op.drop_column(table, "moderation_hidden")
    op.drop_column("student_accounts", "is_admin")
