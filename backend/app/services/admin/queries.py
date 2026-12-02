from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.competitions import OFFICIAL_COMPETITION_NAMES
from app.db.models import Intent, Profile, Recruitment, StudentAccount, User
from app.services.common import timestamp
from app.services.profiles.read import profile_data
from app.services.recruitments import recruitment_data


def account_active():
    """Match accounts eligible to appear in public views."""
    return StudentAccount.status == "active"


def unverified():
    """Match active accounts awaiting identity verification."""
    return account_active() & StudentAccount.verified_at.is_(None)


def profile_public():
    """Match cards visible in public discovery."""
    return Profile.listed.is_(True) & Profile.moderation_hidden.is_(False) & account_active()


def competition_published():
    """Match recruitments in the official competition catalog."""
    return Recruitment.competition.collate("utf8mb4_bin").in_(OFFICIAL_COMPETITION_NAMES)


def recruitment_public():
    """Match recruitments visible in public discovery."""
    return (
        Recruitment.is_published.is_(True)
        & Recruitment.moderation_hidden.is_(False)
        & account_active()
        & competition_published()
    )


def count(db: Session, query) -> int:
    """Count records matching the query before pagination."""
    return db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0


def page_rows(db: Session, query, page: int, size: int):
    """Return the requested rows and total for an ordered query."""
    total = count(db, query)
    offset = (page - 1) * size
    rows = db.execute(query.offset(offset).limit(size)).all() if offset < total else []
    return rows, total


def overview(db: Session) -> dict:
    """Summarize account, discovery and intent counts for operators."""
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
    """Filter and paginate student accounts."""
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
    """Filter and paginate cards with their moderation fields."""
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
    """Filter and paginate recruitments with their moderation fields."""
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
