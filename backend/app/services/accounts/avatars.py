from sqlalchemy.orm import Session

from app.db.models import User
from app.services.common import ServiceError, missing


def choose_avatar(db: Session, user_id: str, avatar_id: str) -> None:
    """Record a legacy account's first avatar choice, allowing identical retries."""
    user = db.get(User, user_id, with_for_update=True)
    if user is None:
        raise missing()
    if user.avatar_id is not None and user.avatar_id != avatar_id:
        raise ServiceError(409, "avatar_already_selected", "头像已选定")
    user.avatar_id = avatar_id
    db.commit()
