from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import DB_DEP, errors, require_admin
from app.api.schemas import admin as s
from app.db.models import Profile, Recruitment
from app.services import admin

router = APIRouter(prefix="/admin", tags=["Admin"], responses=errors(401, 403, 404, 422, 503))

AdminUser = Annotated[str, Depends(require_admin)]
Search = Annotated[str, Query(max_length=120)]
Page = Annotated[int, Query(ge=1)]
PageSize = Annotated[int, Query(ge=1, le=100, alias="pageSize")]


@router.get("/overview", response_model=s.AdminOverview)
def overview(actor: AdminUser, db: Session = DB_DEP):
    return admin.overview(db)


@router.get("/accounts", response_model=s.AdminAccountList)
def accounts(
    actor: AdminUser,
    q: Search = "",
    status: s.AccountStatus = "all",
    page: Page = 1,
    page_size: PageSize = 20,
    db: Session = DB_DEP,
):
    return admin.list_accounts(db, q.strip(), status, page, page_size)


@router.get("/profiles", response_model=s.AdminProfileList)
def profiles(
    actor: AdminUser,
    q: Search = "",
    status: s.ProfileStatus = "all",
    page: Page = 1,
    page_size: PageSize = 20,
    db: Session = DB_DEP,
):
    return admin.list_profiles(db, q.strip(), status, page, page_size)


@router.get("/recruitments", response_model=s.AdminRecruitmentList)
def recruitments(
    actor: AdminUser,
    q: Search = "",
    status: s.RecruitmentStatus = "all",
    page: Page = 1,
    page_size: PageSize = 20,
    db: Session = DB_DEP,
):
    return admin.list_recruitments(db, q.strip(), status, page, page_size)


@router.get("/audit", response_model=s.AdminAuditList)
def audit(actor: AdminUser, page: Page = 1, page_size: PageSize = 20, db: Session = DB_DEP):
    return admin.list_audit(db, page, page_size)


@router.post(
    "/accounts/{user_id}/actions",
    response_model=s.AdminAccountActionResult,
    response_model_exclude_unset=True,
    responses=errors(409),
)
def account_action(
    user_id: UUID, data: s.AdminAccountAction, actor: AdminUser, db: Session = DB_DEP
):
    return admin.account_action(db, str(user_id), data.action, data.reason, actor)


@router.patch("/profiles/{user_id}/moderation", status_code=204)
def profile_moderation(
    user_id: UUID, data: s.AdminModeration, actor: AdminUser, db: Session = DB_DEP
):
    admin.moderate(db, Profile, str(user_id), data.hidden, data.reason, actor)


@router.patch("/recruitments/{recruitment_id}/moderation", status_code=204)
def recruitment_moderation(
    recruitment_id: UUID, data: s.AdminModeration, actor: AdminUser, db: Session = DB_DEP
):
    admin.moderate(db, Recruitment, str(recruitment_id), data.hidden, data.reason, actor)
