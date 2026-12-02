from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas.admin import AccountAction
from app.db.models import Profile, Recruitment, StudentAccount, User
from app.services.accounts import reset_password, set_account_status, verify_account
from app.services.accounts.security import operator_audit
from app.services.common import ServiceError, missing


def account_action(
    db: Session, user_id: str, action: AccountAction, reason: str, actor_id: str
) -> dict:
    """Dispatch a protected operator action for a student account."""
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
    """Persist a moderation change with its audit record."""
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
