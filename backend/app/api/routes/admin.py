from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import DB_DEP, errors, require_admin
from app.api.schemas import admin as s
from app.db.models import Profile, Recruitment
from app.services.admin import actions, queries
from app.services.admin import audit as audit_service

router = APIRouter(prefix="/admin", tags=["Admin"], responses=errors(401, 403, 404, 422, 503))

AdminUser = Annotated[str, Depends(require_admin)]
Search = Annotated[str, Query(max_length=120)]
Page = Annotated[int, Query(ge=1)]
PageSize = Annotated[int, Query(ge=1, le=100, alias="pageSize")]


# Return the administrator dashboard totals.
@router.get("/overview", response_model=s.AdminOverview)
def overview(actor: AdminUser, db: Session = DB_DEP):
    return queries.overview(db)


# Find accounts for operator review.
@router.get("/accounts", response_model=s.AdminAccountList)
def accounts(
    actor: AdminUser,
    q: Search = "",
    status: s.AccountStatus = "all",
    page: Page = 1,
    page_size: PageSize = 20,
    db: Session = DB_DEP,
):
    return queries.list_accounts(db, q.strip(), status, page, page_size)


# Find cards for moderation review.
@router.get("/profiles", response_model=s.AdminProfileList)
def profiles(
    actor: AdminUser,
    q: Search = "",
    status: s.ProfileStatus = "all",
    page: Page = 1,
    page_size: PageSize = 20,
    db: Session = DB_DEP,
):
    return queries.list_profiles(db, q.strip(), status, page, page_size)


# Find recruitments for moderation review.
@router.get("/recruitments", response_model=s.AdminRecruitmentList)
def recruitments(
    actor: AdminUser,
    q: Search = "",
    status: s.RecruitmentStatus = "all",
    page: Page = 1,
    page_size: PageSize = 20,
    db: Session = DB_DEP,
):
    return queries.list_recruitments(db, q.strip(), status, page, page_size)


# List operator action records.
@router.get("/audit", response_model=s.AdminAuditList)
def audit(actor: AdminUser, page: Page = 1, page_size: PageSize = 20, db: Session = DB_DEP):
    return audit_service.list_audit(db, page, page_size)


# Apply an operator action to a student account.
@router.post(
    "/accounts/{user_id}/actions",
    response_model=s.AdminAccountActionResult,
    response_model_exclude_unset=True,
    responses=errors(409),
)
def account_action(
    user_id: UUID, data: s.AdminAccountAction, actor: AdminUser, db: Session = DB_DEP
):
    return actions.account_action(db, str(user_id), data.action, data.reason, actor)


# Set the moderation state of a card.
@router.patch("/profiles/{user_id}/moderation", status_code=204)
def profile_moderation(
    user_id: UUID, data: s.AdminModeration, actor: AdminUser, db: Session = DB_DEP
):
    actions.moderate(db, Profile, str(user_id), data.hidden, data.reason, actor)


# Set the moderation state of a recruitment.
@router.patch("/recruitments/{recruitment_id}/moderation", status_code=204)
def recruitment_moderation(
    recruitment_id: UUID, data: s.AdminModeration, actor: AdminUser, db: Session = DB_DEP
):
    actions.moderate(db, Recruitment, str(recruitment_id), data.hidden, data.reason, actor)
