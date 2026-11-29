import sqlalchemy as sa
from alembic import op

revision = "0017_competition_names"
down_revision = "0016_profile_public_defaults"
branch_labels = None
depends_on = None

names = (("美赛", "“美赛” MCM/ICM"), ("AI 智能体+ 大赛校赛", "AI“智能体 +”校赛"))


def rename(before: str, after: str) -> None:
    recruitments = sa.table("recruitments", sa.column("competition"))
    op.get_bind().execute(
        recruitments.update().where(recruitments.c.competition == before).values(competition=after)
    )


def upgrade() -> None:
    for before, after in names:
        rename(before, after)


def downgrade() -> None:
    for before, after in names:
        rename(after, before)
