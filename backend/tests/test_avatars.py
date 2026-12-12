from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.db.models import StudentAccount, User
from app.db.session import SessionLocal
from app.main import app
from app.seed import seed
from app.services.accounts import verify_account
from app.services.accounts.security import hasher
from app.services.common import now

BASE = "/api/v1"
ORIGIN = "https://teamup.test"
AVATAR = "pixels/cat-ears"
REPLACEMENT_AVATAR = "bloom/wink"


@pytest.fixture
def student_mode(monkeypatch):
    """Enable student authentication without requiring a database for validation tests."""
    monkeypatch.setenv("TEAMUP_DB_NAME", "teamup_test")
    monkeypatch.setenv("TEAMUP_AUTH_MODE", "student")
    monkeypatch.setenv("TEAMUP_DEMO_MODE", "false")
    monkeypatch.setenv("TEAMUP_SESSION_SECRET", "test-secret-used-only-by-the-integration-suite")
    monkeypatch.setenv("TEAMUP_ALLOWED_ORIGIN", ORIGIN)
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_registration_rejects_missing_or_invalid_avatar(student_mode):
    """Require a catalog ID and return a short localized error for an invalid choice."""
    credentials = {"studentId": "00012349", "password": ""}
    with TestClient(app, base_url=ORIGIN) as student:
        missing = student.post(
            f"{BASE}/auth/register", json=credentials, headers={"Origin": ORIGIN}
        )
        assert missing.status_code == 422
        assert "avatarId" in missing.json()["error"]["fields"]

        invalid = student.post(
            f"{BASE}/auth/register",
            headers={"Origin": ORIGIN},
            json={**credentials, "avatarId": "pixels/unknown"},
        )
        assert invalid.status_code == 422
        assert invalid.json()["error"]["fields"] == {"avatarId": "请选择图库中的头像"}


def test_avatar_changes_are_visible_on_profile_and_team(migrated_database, student_mode):
    """Show the saved avatar and later changes in public profile and team responses."""
    seed(foundation_only=True)
    student_id = "00012349"
    with TestClient(app, base_url=ORIGIN) as student, TestClient(app, base_url=ORIGIN) as guest:
        registered = student.post(
            f"{BASE}/auth/register",
            headers={"Origin": ORIGIN},
            json={"studentId": student_id, "password": "", "avatarId": AVATAR},
        )
        assert registered.status_code == 201, registered.text
        identity = registered.json()
        assert identity["avatarId"] == AVATAR
        with SessionLocal() as db:
            verify_account(db, student_id)

        headers = {"Origin": ORIGIN, "X-CSRF-Token": registered.headers["X-CSRF-Token"]}
        saved = student.put(
            f"{BASE}/me/profile",
            headers=headers,
            json={
                "nickname": "头像测试同学",
                "college": "统计学院",
                "major": "统计学",
                "grade": "大二",
                "qq": "123456789",
                "contribution": "负责整理数据和检验模型。",
                "skills": ["data-analysis"],
            },
        )
        assert saved.status_code == 200, saved.text
        assert saved.json()["avatarId"] == AVATAR
        public = guest.get(f"{BASE}/profiles/{identity['userId']}")
        assert public.status_code == 200 and public.json()["avatarId"] == AVATAR

        published = student.post(
            f"{BASE}/recruitments",
            headers=headers,
            json={
                "competition": "“美赛” MCM/ICM",
                "teamName": "头像测试队",
                "background": "需要数据分析同学",
                "requirements": [{"skills": ["data-analysis"]}],
            },
        )
        assert published.status_code == 201, published.text
        team = published.json()
        assert team["ownerAvatarId"] == AVATAR
        public_team = guest.get(f"{BASE}/recruitments/{team['id']}")
        assert public_team.status_code == 200 and public_team.json()["ownerAvatarId"] == AVATAR

        changed = student.put(
            f"{BASE}/auth/avatar", json={"avatarId": REPLACEMENT_AVATAR}, headers=headers
        )
        assert changed.status_code == 200
        assert changed.json() == {
            **identity,
            "nickname": "头像测试同学",
            "avatarId": REPLACEMENT_AVATAR,
        }
        public = guest.get(f"{BASE}/profiles/{identity['userId']}")
        assert public.json()["avatarId"] == REPLACEMENT_AVATAR
        public_team = guest.get(f"{BASE}/recruitments/{team['id']}")
        assert public_team.json()["ownerAvatarId"] == REPLACEMENT_AVATAR


def test_legacy_avatar_choice(migrated_database, student_mode):
    """Protect avatar writes and let an existing student choose and replace a design."""
    user_id = str(uuid4())
    credentials = {"studentId": "00012349", "password": "existing-student"}
    with SessionLocal() as db:
        db.add(User(id=user_id, nickname="已有账号"))
        db.flush()
        db.add(
            StudentAccount(
                user_id=user_id,
                student_id=credentials["studentId"],
                password_hash=hasher.hash(credentials["password"]),
                status="active",
                verified_at=now(),
            )
        )
        db.commit()

    headers = {"Origin": ORIGIN}
    path = f"{BASE}/auth/avatar"
    with TestClient(app, base_url=ORIGIN) as student:
        assert student.put(path, json={"avatarId": AVATAR}, headers=headers).status_code == 401
        login = student.post(f"{BASE}/auth/login", headers=headers, json=credentials)
        assert login.status_code == 200, login.text
        assert "avatarId" not in login.json()
        assert student.put(path, json={"avatarId": AVATAR}, headers=headers).status_code == 403
        headers["X-CSRF-Token"] = login.headers["X-CSRF-Token"]
        wrong_origin = student.put(
            path, json={"avatarId": AVATAR}, headers={**headers, "Origin": "https://other.test"}
        )
        assert wrong_origin.status_code == 403
        invalid = student.put(path, json={"avatarId": "pixels/unknown"}, headers=headers)
        assert invalid.status_code == 422
        assert invalid.json()["error"]["fields"] == {"avatarId": "请选择图库中的头像"}
        for _ in range(2):
            saved = student.put(path, json={"avatarId": AVATAR}, headers=headers)
            assert saved.status_code == 200 and saved.json()["avatarId"] == AVATAR
        for _ in range(2):
            updated = student.put(path, json={"avatarId": REPLACEMENT_AVATAR}, headers=headers)
            assert updated.status_code == 200
            assert updated.json() == {**login.json(), "avatarId": REPLACEMENT_AVATAR}
        assert student.get(f"{BASE}/me").json()["avatarId"] == REPLACEMENT_AVATAR
        later = student.post(f"{BASE}/auth/login", headers=headers, json=credentials)
        assert later.status_code == 200 and later.json()["avatarId"] == REPLACEMENT_AVATAR
