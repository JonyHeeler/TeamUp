from sqlalchemy.orm import Session

from app.db.models import User
from app.services.common import missing


def choose_avatar(db: Session, user_id: str, avatar_id: str) -> None:
    """Save or replace a student's selected avatar."""
    user = db.get(User, user_id, with_for_update=True)
    if user is None:
        raise missing()
    user.avatar_id = avatar_id
    db.commit()
