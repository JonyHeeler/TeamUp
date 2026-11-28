import sqlalchemy as sa
from alembic import op

revision = "0016_profile_public_defaults"
down_revision = "0015_self_registration"
branch_labels = None
depends_on = None

fields = ("show_major", "show_grade", "show_experience", "show_competition_intent")


def upgrade() -> None:
    for field in fields:
        op.alter_column("profiles", field, server_default=sa.text("1"))


def downgrade() -> None:
    for field in fields:
        default = sa.text("0") if field == "show_competition_intent" else None
        op.alter_column("profiles", field, server_default=default)
