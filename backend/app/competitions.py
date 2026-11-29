from typing import NamedTuple


class CompetitionName(NamedTuple):
    """Pair the Chinese and English names of an official competition."""

    name: str
    english: str


OFFICIAL_COMPETITIONS = {
    "mcm-icm": CompetitionName("“美赛” MCM/ICM", "MCM / ICM"),
    "ai-agent-campus": CompetitionName("AI“智能体 +”校赛", "AI Agent+ Campus Contest"),
    "projects-other": CompetitionName("项目与其他", "Projects & Other"),
}
OFFICIAL_COMPETITION_NAMES = tuple(
    competition.name for competition in OFFICIAL_COMPETITIONS.values()
)
