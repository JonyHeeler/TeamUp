from sqlalchemy import select
from sqlalchemy.orm import Session, aliased

from app.db.models import AdminAuditEvent, Recruitment, StudentAccount, User
from app.services.admin.queries import page_rows
from app.services.common import timestamp


def list_audit(db: Session, page: int, size: int) -> dict:
    """List paginated operator audit records with actor and target labels."""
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
