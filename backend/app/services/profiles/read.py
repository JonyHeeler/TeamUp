from typing import Any

from sqlalchemy import null, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.config import get_settings
from app.db.models import Contact, Profile, ProfileEvidence
from app.services.common import active_account, missing, visible_member
from app.services.skill_search import matches_skill

PROFILE_FIELDS = {
    "college": "college",
    "major": "major",
    "grade": "grade",
    "experience": "experience",
    "competitionIntent": "competition_intent",
}


def profile_data(profile: Profile, private: bool = False) -> dict[str, Any]:
    """Project a profile according to its visibility settings."""
    result = {
        "userId": profile.user_id,
        "nickname": profile.user.nickname,
        "avatarId": profile.user.avatar_id,
        "skills": sorted(s.code for s in profile.skills),
        "contribution": profile.introduction,
        "customSkills": profile.custom_skills or [],
    }
    for field, attribute in PROFILE_FIELDS.items():
        value = getattr(profile, attribute)
        if private or (value and getattr(profile, "show_" + attribute)):
            result[field] = value
    if private or (profile.show_experience and profile.projects):
        result["projects"] = profile.projects or []
    if private:
        result["listed"] = profile.listed
        result["moderationHidden"] = profile.moderation_hidden
        result["publicFields"] = {
            "qq": profile.show_qq,
            **{
                field: getattr(profile, "show_" + attribute)
                for field, attribute in PROFILE_FIELDS.items()
            },
        }
    return result


def list_profiles(
    db: Session, skill: str | None = None, *, member_view: bool = True
) -> list[dict[str, Any]]:
    """List public profiles filtered by skill."""
    query = (
        select(Profile)
        .options(joinedload(Profile.user), selectinload(Profile.skills))
        .where(Profile.listed.is_(True), Profile.moderation_hidden.is_(False))
    )
    if get_settings().auth_mode == "student":
        query = query.where(active_account(Profile.user_id))
    if member_view:
        query = query.outerjoin(Contact, (Contact.user_id == Profile.user_id) & Profile.show_qq)
        query = query.add_columns(Contact.qq)
    else:
        query = query.add_columns(null())
    return [
        public_data(profile, qq)
        for profile, qq in db.execute(query.order_by(Profile.user_id))
        if not skill
        or not skill.strip()
        or matches_skill(
            skill, (tag.code for tag in profile.skills), descriptions=(profile.introduction,)
        )
    ]


def evidence_ids(db: Session, user_id: str) -> list[str]:
    """List profile evidence identifiers in display order."""
    return list(
        db.scalars(
            select(ProfileEvidence.id)
            .where(ProfileEvidence.user_id == user_id)
            .order_by(ProfileEvidence.position)
        )
    )


def get_evidence(db: Session, user_id: str, image_id: str, viewer_id: str | None) -> bytes:
    """Read an evidence image when the viewer is allowed."""
    query = (
        select(ProfileEvidence.image)
        .join(Profile, Profile.user_id == ProfileEvidence.user_id)
        .where(ProfileEvidence.user_id == user_id, ProfileEvidence.id == image_id)
    )
    if viewer_id != user_id:
        query = query.where(
            Profile.show_experience.is_(True),
            Profile.listed.is_(True),
            Profile.moderation_hidden.is_(False),
        )
    if get_settings().auth_mode == "student":
        query = query.where(active_account(ProfileEvidence.user_id))
    image = db.scalar(query)
    if image is None:
        raise missing()
    return image


def get_profile(
    db: Session, user_id: str, private: bool = False, *, member_view: bool = True
) -> dict[str, Any]:
    """Read the public or owner view of a profile."""
    profile = db.get(Profile, user_id)
    if not profile or (
        not private
        and (not profile.listed or profile.moderation_hidden or not visible_member(db, user_id))
    ):
        raise missing()
    result = profile_data(profile, private)
    if private:
        contact = db.get(Contact, user_id)
        result["qq"] = contact.qq if contact else None
    elif member_view and profile.show_qq:
        contact = db.get(Contact, user_id)
        if contact:
            result["qq"] = contact.qq
    if private or (member_view and profile.show_experience):
        ids = evidence_ids(db, user_id)
        if private or ids:
            result["evidenceIds"] = ids
    return result


def public_data(profile: Profile, qq: str | None) -> dict[str, Any]:
    """Attach the contact selected by the public visibility query."""
    result = profile_data(profile)
    if qq is not None:
        result["qq"] = qq
    return result
