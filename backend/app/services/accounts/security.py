import hashlib
import hmac
import re
from datetime import UTC, timedelta
from uuid import uuid4

from argon2 import PasswordHasher
from sqlalchemy import select
from sqlalchemy.dialects.mysql import insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import AccountAuditEvent, AccountRateLimit, AdminAuditEvent
from app.services.common import ServiceError, now

hasher = PasswordHasher()
DUMMY_HASH = hasher.hash("TeamUP dummy password 2026!")


def digest(value: str) -> str:
    """Hash a sensitive token for storage."""
    return hashlib.sha256(value.encode()).hexdigest()


def validate_student_id(value: str) -> str:
    """Validate and normalize a student identifier."""
    if not re.fullmatch(r"[A-Za-z0-9]{4,32}", value):
        raise ServiceError(422, "validation_error", "学号格式无效")
    return value


def audit(db: Session, event: str, user_id: str | None = None) -> None:
    """Record an account security event in the current transaction."""
    db.add(AccountAuditEvent(id=str(uuid4()), user_id=user_id, event=event, created_at=now()))


def operator_audit(
    db: Session,
    action: str,
    *,
    actor_id: str | None = None,
    user_id: str | None = None,
    recruitment_id: str | None = None,
    reason: str | None = None,
) -> None:
    """Record an operator action in the same transaction as its change."""
    db.add(
        AdminAuditEvent(
            id=str(uuid4()),
            actor_id=actor_id,
            action=action,
            target_user_id=user_id,
            target_recruitment_id=recruitment_id,
            reason=reason,
            created_at=now(),
        )
    )


def limit(db: Session, student_id: str, source: str, action: str) -> None:
    # Fixed windows are stored in the database and updated atomically across workers.
    """Apply account action rate limits for the user and source."""
    timestamp = now()
    window = int(timestamp.replace(tzinfo=UTC).timestamp()) // 900
    for name, value, cap in [("id", student_id, 10), ("source", source, 50)]:
        key = hmac.new(
            get_settings().session_secret.encode(),
            f"{action}:{name}:{value}:{window}".encode(),
            hashlib.sha256,
        ).hexdigest()
        statement = insert(AccountRateLimit).values(
            key_hash=key, expires_at=timestamp + timedelta(minutes=16), attempts=1
        )
        db.execute(statement.on_duplicate_key_update(attempts=AccountRateLimit.attempts + 1))
        attempts = db.scalar(
            select(AccountRateLimit.attempts).where(AccountRateLimit.key_hash == key)
        )
        if attempts > cap:
            db.commit()
            raise ServiceError(429, "rate_limited", "操作过于频繁，请稍后重试")
    db.commit()
