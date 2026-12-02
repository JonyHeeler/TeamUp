from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session, aliased, selectinload

from app.api.schemas.admin import AccountAction
from app.competitions import OFFICIAL_COMPETITION_NAMES
from app.db.models import AdminAuditEvent, Intent, Profile, Recruitment, StudentAccount, User
from app.services.accounts import reset_password, set_account_status, verify_account
from app.services.accounts.security import operator_audit
from app.services.common import ServiceError, missing, timestamp
from app.services.profiles.read import profile_data
from app.services.recruitments import recruitment_data


def account_active():
    return StudentAccount.status == "active"


def unverified():
    return account_active() & StudentAccount.verified_at.is_(None)


def profile_public():
    return Profile.listed.is_(True) & Profile.moderation_hidden.is_(False) & account_active()


def competition_published():
    return Recruitment.competition.collate("utf8mb4_bin").in_(OFFICIAL_COMPETITION_NAMES)


def recruitment_public():
    return (
        Recruitment.is_published.is_(True)
        & Recruitment.moderation_hidden.is_(False)
        & account_active()
        & competition_published()
    )


def count(db: Session, query) -> int:
    return db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0


def page_rows(db: Session, query, page: int, size: int):
    total = count(db, query)
    offset = (page - 1) * size
    rows = db.execute(query.offset(offset).limit(size)).all() if offset < total else []
    return rows, total


def overview(db: Session) -> dict:
    profiles = select(Profile.user_id).join(
        StudentAccount, StudentAccount.user_id == Profile.user_id
    )
    recruitments = select(Recruitment.id).join(
        StudentAccount, StudentAccount.user_id == Recruitment.owner_id
    )
    intents = dict(db.execute(select(Intent.status, func.count()).group_by(Intent.status)).all())
    accounts = select(StudentAccount.user_id)
    return {
        "accounts": count(db, accounts),
        "unverifiedAccounts": count(db, accounts.where(unverified())),
        "publicProfiles": count(db, profiles.where(profile_public())),
        "publicRecruitments": count(db, recruitments.where(recruitment_public())),
        "pendingIntents": intents.get("pending", 0),
        "acceptedIntents": intents.get("accepted", 0),
        "declinedIntents": intents.get("declined", 0),
    }


def list_accounts(db: Session, q: str, status: str, page: int, size: int) -> dict:
    query = select(
        StudentAccount.user_id,
        StudentAccount.student_id,
        StudentAccount.status,
        StudentAccount.verified_at,
        StudentAccount.is_admin,
        User.nickname,
    ).join(User, User.id == StudentAccount.user_id)
    if q:
        query = query.where(
            or_(
                User.nickname.contains(q, autoescape=True),
                cast(StudentAccount.student_id, String).contains(q, autoescape=True),
            )
        )
    if status == "unverified":
        query = query.where(unverified())
    elif status != "all":
        query = query.where(StudentAccount.status == status)
    rows, total = page_rows(db, query.order_by(StudentAccount.student_id), page, size)
    return {
        "items": [
            {
                "userId": row.user_id,
                "studentId": row.student_id,
                "nickname": row.nickname,
                "status": row.status,
                "verifiedAt": timestamp(row.verified_at) if row.verified_at else None,
                "isAdmin": row.is_admin,
            }
            for row in rows
        ],
        "total": total,
    }


def list_profiles(db: Session, q: str, status: str, page: int, size: int) -> dict:
    query = (
        select(Profile, StudentAccount.student_id, StudentAccount.status)
        .join(StudentAccount, StudentAccount.user_id == Profile.user_id)
        .join(User, User.id == Profile.user_id)
        .options(selectinload(Profile.user), selectinload(Profile.skills))
    )
    if q:
        query = query.where(
            or_(
                User.nickname.contains(q, autoescape=True),
                cast(StudentAccount.student_id, String).contains(q, autoescape=True),
            )
        )
    filters = {
        "public": profile_public(),
        "private": Profile.moderation_hidden.is_(False) & ~profile_public(),
        "hidden": Profile.moderation_hidden.is_(True),
    }
    if status != "all":
        query = query.where(filters[status])
    rows, total = page_rows(db, query.order_by(StudentAccount.student_id), page, size)
    items = []
    for profile, student_id, account_status in rows:
        content = profile_data(profile) if profile.listed else {}
        items.append(
            {
                "userId": profile.user_id,
                "studentId": student_id,
                "nickname": profile.user.nickname,
                "listed": profile.listed,
                "moderationHidden": profile.moderation_hidden,
                "accountActive": account_status == "active",
                "contribution": content.get("contribution"),
                "experience": content.get("experience"),
                "customSkills": content.get("customSkills", []),
                "skills": content.get("skills", []),
            }
        )
    return {"items": items, "total": total}


def list_recruitments(db: Session, q: str, status: str, page: int, size: int) -> dict:
    query = (
        select(Recruitment, StudentAccount.status)
        .join(StudentAccount, StudentAccount.user_id == Recruitment.owner_id)
        .join(User, User.id == Recruitment.owner_id)
        .options(selectinload(Recruitment.owner), selectinload(Recruitment.skills))
    )
    if q:
        query = query.where(
            or_(
                Recruitment.team_name.contains(q, autoescape=True),
                cast(Recruitment.team_number, String).contains(q, autoescape=True),
                Recruitment.competition.contains(q, autoescape=True),
                User.nickname.contains(q, autoescape=True),
            )
        )
    filters = {
        "public": recruitment_public(),
        "unpublished": Recruitment.moderation_hidden.is_(False) & ~recruitment_public(),
        "hidden": Recruitment.moderation_hidden.is_(True),
    }
    if status != "all":
        query = query.where(filters[status])
    rows, total = page_rows(
        db, query.order_by(Recruitment.created_at.desc(), Recruitment.id.desc()), page, size
    )
    items = []
    for recruitment, account_status in rows:
        content = recruitment_data(recruitment) if recruitment.is_published else {}
        items.append(
            {
                "id": recruitment.id,
                "teamName": recruitment.team_name,
                "teamNumber": recruitment.team_number,
                "competition": recruitment.competition,
                "ownerNickname": recruitment.owner.nickname,
                "isPublished": recruitment.is_published,
                "publishedCompetition": recruitment.competition in OFFICIAL_COMPETITION_NAMES,
                "moderationHidden": recruitment.moderation_hidden,
                "accountActive": account_status == "active",
                "background": content.get("background"),
                "openings": content.get("openings"),
                "requirements": content.get("requirements", []),
            }
        )
    return {"items": items, "total": total}


def list_audit(db: Session, page: int, size: int) -> dict:
    actor = aliased(User)
    actor_account = aliased(StudentAccount)
    target = aliased(User)
    target_account = aliased(StudentAccount)
    query = (
        select(
            AdminAuditEvent.id,
            actor.nickname.label("actor_nickname"),
            actor_account.student_id.label("actor_student_id"),
            AdminAuditEvent.action,
            target.nickname.label("target_nickname"),
            target_account.student_id.label("target_student_id"),
            Recruitment.team_name,
            Recruitment.team_number,
            AdminAuditEvent.reason,
            AdminAuditEvent.created_at,
        )
        .select_from(AdminAuditEvent)
        .outerjoin(actor, actor.id == AdminAuditEvent.actor_id)
        .outerjoin(actor_account, actor_account.user_id == AdminAuditEvent.actor_id)
        .outerjoin(target, target.id == AdminAuditEvent.target_user_id)
        .outerjoin(target_account, target_account.user_id == AdminAuditEvent.target_user_id)
        .outerjoin(Recruitment, Recruitment.id == AdminAuditEvent.target_recruitment_id)
        .order_by(AdminAuditEvent.created_at.desc(), AdminAuditEvent.id.desc())
    )
    rows, total = page_rows(db, query, page, size)
    return {
        "items": [
            {
                "id": row.id,
                "actorNickname": row.actor_nickname,
                "actorStudentId": row.actor_student_id,
                "action": row.action,
                "targetLabel": row.team_name or row.target_nickname or "目标记录",
                "targetReference": row.team_number or row.target_student_id,
                "reason": row.reason,
                "createdAt": timestamp(row.created_at),
            }
            for row in rows
        ],
        "total": total,
    }


def account_action(
    db: Session, user_id: str, action: AccountAction, reason: str, actor_id: str
) -> dict:
    target = db.execute(
        select(StudentAccount.student_id, StudentAccount.is_admin).where(
            StudentAccount.user_id == user_id
        )
    ).one_or_none()
    if target is None:
        raise missing()
    # Reject other operators before taking a second account lock.
    if target.is_admin:
        raise ServiceError(403, "protected_account", "管理员账号请在运营终端处理")
    student_id = target.student_id
    if action == "reset_password":
        password = reset_password(db, student_id, actor_id=actor_id, reason=reason)
        return {"temporaryPassword": password}
    if action == "verify":
        verify_account(db, student_id, actor_id=actor_id, reason=reason)
    else:
        status = "suspended" if action == "suspend" else "active"
        set_account_status(db, student_id, status, actor_id=actor_id, reason=reason)
    return {}


def moderate(
    db: Session,
    model: type[Profile] | type[Recruitment],
    record_id: str,
    hidden: bool,
    reason: str,
    actor_id: str,
) -> None:
    if model is Profile:
        # Match profile edits' User-before-Profile lock order for the audit FK.
        db.scalar(select(User.id).where(User.id == record_id).with_for_update(read=True))
    record = db.get(model, record_id, with_for_update=True)
    if record is None:
        raise missing()
    if record.moderation_hidden != hidden:
        record.moderation_hidden = hidden
        suffix = "hidden" if hidden else "restored"
        if isinstance(record, Profile):
            operator_audit(
                db, f"profile_{suffix}", actor_id=actor_id, user_id=record_id, reason=reason
            )
        else:
            operator_audit(
                db,
                f"recruitment_{suffix}",
                actor_id=actor_id,
                recruitment_id=record_id,
                reason=reason,
            )
    db.commit()
