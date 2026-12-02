import argparse

from sqlalchemy import select

from app.config import get_settings
from app.db.models import StudentAccount
from app.db.session import SessionLocal
from app.services.accounts import reset_password, set_account_status, set_admin_role, verify_account
from app.services.common import ServiceError


def main() -> None:
    """Review student identities or manage account access from the operator CLI."""
    parser = argparse.ArgumentParser(description="TeamUP 学号账号管理")
    parser.add_argument(
        "action",
        choices=("review", "verify", "reset", "suspend", "restore", "grant-admin", "revoke-admin"),
    )
    args = parser.parse_args()
    settings = get_settings()
    if settings.auth_mode != "student":
        parser.error("请连接独立的学生账号环境")

    try:
        with SessionLocal() as db:
            if args.action == "review":
                pending = db.scalars(
                    select(StudentAccount.student_id)
                    .where(StudentAccount.verified_at.is_(None), StudentAccount.status == "active")
                    .order_by(StudentAccount.student_id)
                ).all()
                print("\n".join(pending) if pending else "暂无待核验学号。")
                return
            student_id = input("目标学号：").strip()
            if args.action == "reset":
                password = reset_password(db, student_id)
                print(f"新密码：{password}\n请私下交给本人。旧密码和会话已失效。")
            elif args.action == "verify":
                verify_account(db, student_id)
                print("已标记为核验通过。")
            elif args.action == "grant-admin":
                password = set_admin_role(db, student_id, True)
                if password:
                    print(f"已授予管理员权限。临时密码：{password}\n请私下交给本人，旧会话已失效。")
                else:
                    print("该账号已有管理员权限。")
            elif args.action == "revoke-admin":
                set_admin_role(db, student_id, False)
                print("该账号的管理员权限已撤销。")
            else:
                status = "suspended" if args.action == "suspend" else "active"
                set_account_status(db, student_id, status)
                print("账号状态已更新。")
    except ServiceError as error:
        parser.error(error.message)


if __name__ == "__main__":
    main()
