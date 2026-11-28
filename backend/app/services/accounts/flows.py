from secrets import token_urlsafe
from uuid import uuid4

from argon2.exceptions import InvalidHashError, VerifyMismatchError
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.models import Recruitment, StudentAccount, User
from app.services.accounts.security import (
    DUMMY_HASH,
    audit,
    hasher,
    limit,
    validate_student_id,
)
from app.services.accounts.sessions import create_session, revoke_user_sessions
from app.services.common import ServiceError, now


def lock_account(db: Session, student_id: str) -> StudentAccount:
    """Find and lock an account for an operator action."""
    validate_student_id(student_id)
    account = db.scalar(
        select(StudentAccount).where(StudentAccount.student_id == student_id).with_for_update()
    )
    if account is None:
        raise ServiceError(404, "not_found", "账户不存在")
    return account


def set_account_status(db: Session, student_id: str, status: str) -> None:
    """Change an account status and revoke access when needed."""
    if status not in {"active", "suspended"}:
        raise ServiceError(422, "invalid_status", "账户状态无效")
    account = lock_account(db, student_id)
    account.status = status
    if status == "suspended":
        db.execute(
            update(Recruitment)
            .where(Recruitment.owner_id == account.user_id, Recruitment.is_published.is_(True))
            .values(is_published=False)
        )
        revoke_user_sessions(db, account.user_id)
    audit(db, "status_" + status, account.user_id)
    db.commit()


def verify_account(db: Session, student_id: str) -> None:
    """Record the operator's identity check without changing account access."""
    account = lock_account(db, student_id)
    account.verified_at = now()
    audit(db, "verified", account.user_id)
    db.commit()


def register(db: Session, student_id: str, password: str, source: str):
    """Register a student account for later identity review."""
    validate_student_id(student_id)
    limit(db, student_id, source, "register")
    if db.scalar(select(StudentAccount).where(StudentAccount.student_id == student_id)):
        raise ServiceError(409, "account_exists", "账户已存在")
    user_id = str(uuid4())
    db.add(User(id=user_id, nickname="未设置昵称"))
    db.flush()
    db.add(
        StudentAccount(
            user_id=user_id,
            student_id=student_id,
            password_hash=hasher.hash(password),
            status="active",
        )
    )
    token = create_session(db, user_id)
    audit(db, "registered", user_id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ServiceError(409, "account_exists", "账户已存在") from None
    return user_id, token


def login(db: Session, student_id: str, password: str, source: str):
    """Authenticate a student and create a session."""
    validate_student_id(student_id)
    limit(db, student_id, source, "login")
    account = db.scalar(
        select(StudentAccount).where(StudentAccount.student_id == student_id).with_for_update()
    )
    try:
        valid = hasher.verify(account.password_hash if account else DUMMY_HASH, password)
    except (VerifyMismatchError, InvalidHashError):
        valid = False
    if not account or not valid or account.status != "active":
        audit(db, "login_failed")
        db.commit()
        if account is None:
            raise ServiceError(401, "student_not_registered", "学号未注册")
        raise ServiceError(401, "invalid_credentials", "学号或密码错误")
    if hasher.check_needs_rehash(account.password_hash):
        account.password_hash = hasher.hash(password)
    token = create_session(db, account.user_id)
    audit(db, "login", account.user_id)
    db.commit()
    return account.user_id, token


def reset_password(db: Session, student_id: str) -> str:
    """Generate a replacement password for the operator and revoke prior sessions."""
    account = lock_account(db, student_id)
    if account.status != "active":
        raise ServiceError(409, "inactive_account", "请先恢复该账号")
    password = token_urlsafe(24)
    account.password_hash = hasher.hash(password)
    revoke_user_sessions(db, account.user_id)
    audit(db, "password_reset", account.user_id)
    db.commit()
    return password


def change_password(db: Session, user_id: str, current: str, password: str, source: str) -> None:
    """Change a password after verifying the current password."""
    limit(db, user_id, source, "change")
    account = db.get(StudentAccount, user_id, with_for_update=True)
    try:
        valid = account and hasher.verify(account.password_hash, current)
    except (VerifyMismatchError, InvalidHashError):
        valid = False
    if not valid:
        raise ServiceError(401, "invalid_credentials", "当前密码错误")
    account.password_hash = hasher.hash(password)
    revoke_user_sessions(db, user_id)
    audit(db, "password_changed", user_id)
    db.commit()
