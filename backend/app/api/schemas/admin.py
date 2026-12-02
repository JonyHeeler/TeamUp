from datetime import datetime
from typing import Annotated, Literal

from pydantic import StringConstraints

from app.api.schemas.base import DTO, Skill
from app.api.schemas.recruitments import RecruitmentRequirement

AccountStatus = Literal["all", "active", "suspended", "unverified"]
ProfileStatus = Literal["all", "public", "private", "hidden"]
RecruitmentStatus = Literal["all", "public", "unpublished", "hidden"]
AccountAction = Literal["verify", "suspend", "restore", "reset_password"]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=250)]


class AdminOverview(DTO):
    accounts: int
    unverifiedAccounts: int
    publicProfiles: int
    publicRecruitments: int
    pendingIntents: int
    acceptedIntents: int
    declinedIntents: int


class AdminAccount(DTO):
    userId: str
    studentId: str
    nickname: str
    status: Literal["active", "suspended"]
    verifiedAt: datetime | None
    isAdmin: bool


class AdminProfile(DTO):
    userId: str
    studentId: str
    nickname: str
    listed: bool
    moderationHidden: bool
    accountActive: bool
    contribution: str | None
    experience: str | None
    customSkills: list[str]
    skills: list[Skill]


class AdminRecruitment(DTO):
    id: str
    teamName: str
    teamNumber: str
    competition: str
    ownerNickname: str
    isPublished: bool
    publishedCompetition: bool
    moderationHidden: bool
    accountActive: bool
    background: str | None
    openings: str | None
    requirements: list[RecruitmentRequirement]


class AdminAudit(DTO):
    id: str
    actorNickname: str | None
    actorStudentId: str | None
    action: str
    targetLabel: str
    targetReference: str | None
    reason: str | None
    createdAt: datetime


class AdminAccountList(DTO):
    items: list[AdminAccount]
    total: int


class AdminProfileList(DTO):
    items: list[AdminProfile]
    total: int


class AdminRecruitmentList(DTO):
    items: list[AdminRecruitment]
    total: int


class AdminAuditList(DTO):
    items: list[AdminAudit]
    total: int


class AdminAccountAction(DTO):
    action: AccountAction
    reason: Reason


class AdminAccountActionResult(DTO):
    temporaryPassword: str | None = None


class AdminModeration(DTO):
    hidden: bool
    reason: Reason
