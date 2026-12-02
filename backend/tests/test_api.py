import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url

from app.config import get_settings
from app.main import app

BASE = "/api/v1"
ORIGIN = "http://127.0.0.1:5180"
CAPTAIN = "captain"
FIRST = "candidate-a"
THIRD = "candidate-b"


def test_request_validation_and_disabled_demo(monkeypatch):
    """Check validation with demo authentication explicitly disabled."""
    monkeypatch.setenv("TEAMUP_AUTH_MODE", "off")
    monkeypatch.setenv("TEAMUP_ALLOWED_ORIGIN", ORIGIN)
    monkeypatch.setenv("TEAMUP_DEMO_MODE", "false")
    get_settings.cache_clear()
    try:
        with TestClient(app) as client:
            invalid = client.post(f"{BASE}/demo/session", json={"persona": CAPTAIN})
            assert invalid.status_code == 403
            disabled = post(client, "/demo/session", persona=CAPTAIN)
            assert disabled.status_code == 404
            assert "error" in disabled.json()
            missing = client.get(f"{BASE}/me")
            assert missing.status_code == 401
            assert "no-store" in missing.headers["cache-control"]
    finally:
        get_settings.cache_clear()


def test_intent_response_examples_match_contract():
    """Validate each checked-in intent response against its response model."""
    from app.api.schemas.intents import Intent, IntentDetail
    from app.api.schemas.system import Error

    path = Path(__file__).resolve().parents[2] / "contracts/examples/intent-responses.json"
    examples = json.loads(path.read_text(encoding="utf-8"))
    pending = Intent.model_validate(examples["pendingForRecipient"])
    assert pending.status == "pending" and pending.canRespond
    accepted = IntentDetail.model_validate(examples["acceptedDetailForCaptain"])
    assert accepted.status == "accepted" and accepted.counterpartQq.startswith("DEMO-QQ-")
    declined = IntentDetail.model_validate(examples["declinedDetailForCaptain"])
    assert (
        declined.status == "declined"
        and "counterpartQq" not in examples["declinedDetailForCaptain"]
    )
    assert examples["nonParticipant"]["status"] == 404
    Error.model_validate(examples["nonParticipant"]["body"])


def test_hidden_account_endpoints_are_disabled_in_demo(monkeypatch):
    monkeypatch.setenv("TEAMUP_AUTH_MODE", "demo")
    monkeypatch.setenv("TEAMUP_DEMO_MODE", "true")
    monkeypatch.setenv("TEAMUP_ALLOWED_ORIGIN", ORIGIN)
    get_settings.cache_clear()
    try:
        with TestClient(app) as client:
            assert client.get(f"{BASE}/auth/capabilities").json() == {"mode": "demo"}
            assert client.get(f"{BASE}/admin/overview").status_code == 404
            assert (
                post(client, "/auth/login", studentId="0012345678", password="test").status_code
                == 404
            )
            assert post(client, "/auth/register").status_code == 404
            assert post(client, "/auth/password/reset/confirm").status_code == 404
    finally:
        get_settings.cache_clear()


@pytest.fixture
def migrated_database(monkeypatch):
    """Migrate the empty test schema and remove its tables after a test."""
    database_url = os.environ.get("TEAMUP_TEST_DATABASE_URL")
    if not database_url:
        pytest.skip("Set TEAMUP_TEST_DATABASE_URL to run isolated MySQL tests")
    url = make_url(database_url)
    if url.drivername != "mysql+pymysql" or url.database != "teamup_test":
        pytest.fail("Integration tests require the dedicated MySQL teamup_test database")
    engine = create_engine(url)
    backend = Path(__file__).resolve().parents[1]
    config = Config(backend / "alembic.ini")
    config.set_main_option("script_location", str(backend / "migrations"))
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT DATABASE()")) == "teamup_test"
        assert not inspect(connection).get_table_names(), "Use an empty teamup_test database"

    monkeypatch.setenv("TEAMUP_DB_HOST", url.host or "127.0.0.1")
    monkeypatch.setenv("TEAMUP_DB_PORT", str(url.port or 3306))
    monkeypatch.setenv("TEAMUP_DB_NAME", "teamup_test")
    monkeypatch.setenv("TEAMUP_DB_USER", url.username or "")
    monkeypatch.setenv("TEAMUP_DB_PASSWORD", url.password or "")
    monkeypatch.setenv("TEAMUP_AUTH_MODE", "demo")
    monkeypatch.setenv("TEAMUP_DEMO_MODE", "true")
    monkeypatch.setenv("TEAMUP_SESSION_SECRET", "test-secret-used-only-by-the-integration-suite")
    monkeypatch.setenv("TEAMUP_ALLOWED_ORIGIN", ORIGIN)
    get_settings.cache_clear()
    try:
        with TestClient(app) as client:
            assert client.get(f"{BASE}/health/ready").status_code == 503
        command.upgrade(config, "head")
        yield
    finally:
        # This fixture started with an empty schema and only owns its migration tables.
        with engine.begin() as connection:
            tables = inspect(connection).get_table_names()
            if "admin_audit_events" in tables:
                connection.execute(text("DELETE FROM admin_audit_events"))
            if "intents" in tables:
                connection.execute(text("DELETE FROM intents"))
            if "recruitment_skills" in tables:
                connection.execute(text("DELETE FROM recruitment_skills"))
            if "recruitments" in tables:
                connection.execute(text("DELETE FROM recruitments"))
        command.downgrade(config, "base")
        with engine.begin() as connection:
            connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
        engine.dispose()
        get_settings.cache_clear()


def start_session(client, persona):
    response = client.post(
        f"{BASE}/demo/session", headers={"Origin": ORIGIN}, json={"persona": persona}
    )
    assert response.status_code == 200, response.text
    assert response.json()["persona"] == persona
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie and "max-age" in cookie
    assert "no-store" in response.headers["cache-control"]
    assert client.get(f"{BASE}/me").json() == response.json()
    return response.json()["userId"]


def post(client, path, **payload):
    return client.post(f"{BASE}{path}", json=payload, headers={"Origin": ORIGIN})


def test_student_account_lifecycle(migrated_database, monkeypatch):
    from sqlalchemy import select

    from app.db.models import StudentAccount
    from app.db.session import SessionLocal
    from app.seed import seed
    from app.services.accounts import reset_password, set_account_status, verify_account

    origin = "https://teamup.test"
    student_id = "0012345678"
    password = ""
    monkeypatch.setenv("TEAMUP_AUTH_MODE", "student")
    monkeypatch.setenv("TEAMUP_DEMO_MODE", "false")
    monkeypatch.setenv("TEAMUP_ALLOWED_ORIGIN", origin)
    get_settings.cache_clear()
    seed(foundation_only=True)

    def send(client, path, **payload):
        return client.post(f"{BASE}{path}", headers={"Origin": origin}, json=payload)

    def login(client, secret):
        return send(client, "/auth/login", studentId=student_id, password=secret)

    with TestClient(app, base_url=origin) as student, TestClient(app, base_url=origin) as other:
        assert student.get(f"{BASE}/auth/capabilities").json() == {"mode": "student"}
        assert student.get(f"{BASE}/competitions").status_code == 200
        assert student.get(f"{BASE}/profiles").json() == {"items": []}
        assert student.get(f"{BASE}/recruitments").json() == {"items": []}
        assert send(student, "/demo/session", persona=CAPTAIN).status_code == 404
        unknown = login(student, password)
        assert unknown.status_code == 401
        assert unknown.json()["error"]["code"] == "student_not_registered"
        first = send(
            student,
            "/auth/register",
            studentId=student_id,
            password=password,
        )
        assert first.status_code == 201, first.text
        assert student_id not in first.text
        identity = first.json()
        assert identity["kind"] == "student" and "persona" not in identity
        cookie = first.headers["set-cookie"]
        assert "__Host-teamup_account=" in cookie and all(
            p in cookie.lower() for p in ("secure", "httponly", "samesite=strict", "path=/")
        )
        restored = student.get(f"{BASE}/me")
        assert restored.json() == identity
        csrf = restored.headers["X-CSRF-Token"]
        assert student.get(f"{BASE}/me/profile").status_code == 404
        assert student.get(f"{BASE}/profiles").json() == {"items": []}

        duplicate = send(
            other,
            "/auth/register",
            studentId=student_id,
            password=password,
        )
        assert duplicate.status_code == 409
        assert duplicate.json()["error"]["code"] == "account_exists"
        assert other.get(f"{BASE}/me").status_code == 401
        with SessionLocal() as db:
            query = select(StudentAccount).where(StudentAccount.student_id == student_id)
            assert db.scalar(query).verified_at is None
            verify_account(db, student_id)
            assert db.scalar(query).verified_at is not None

        draft = {
            "nickname": "账号试点同学",
            "college": "统计学院",
            "major": "统计学",
            "grade": "大二",
            "qq": "123456789",
            "contribution": "负责整理数据和检验模型。",
            "skills": ["data-analysis"],
        }
        profile = f"{BASE}/me/profile"
        assert student.put(profile, headers={"Origin": origin}, json=draft).status_code == 403
        saved = student.put(profile, headers={"Origin": origin, "X-CSRF-Token": csrf}, json=draft)
        assert saved.status_code == 200, saved.text
        assert all(saved.json()["publicFields"].values())
        public = student.get(f"{BASE}/profiles/{identity['userId']}")
        assert (
            public.status_code == 200
            and student_id not in public.text
            and public.json()["qq"] == draft["qq"]
        )
        profile_url = f"{BASE}/profiles/{identity['userId']}"
        guest_profile = other.get(profile_url).json()
        assert guest_profile["nickname"] == draft["nickname"]
        assert "qq" not in guest_profile and "evidenceIds" not in guest_profile
        assert "qq" not in other.get(f"{BASE}/profiles").json()["items"][0]
        assert other.get(f"{profile_url}/evidence/{identity['userId']}").status_code == 401
        assert other.get(f"{BASE}/me/profile").status_code == 401
        headers = {"Origin": origin, "X-CSRF-Token": csrf}
        hidden = student.put(
            profile, headers=headers, json={**draft, "publicFields": {"major": False}}
        )
        assert hidden.status_code == 200 and hidden.json()["publicFields"]["major"] is False
        saved_again = student.put(profile, headers=headers, json=draft)
        assert (
            saved_again.status_code == 200 and saved_again.json()["publicFields"]["major"] is False
        )
        assert "major" not in other.get(profile_url).json()

        recruitment = student.post(
            f"{BASE}/recruitments",
            headers={"Origin": origin, "X-CSRF-Token": csrf},
            json={
                "competition": "“美赛” MCM/ICM",
                "teamName": "预览队",
                "background": "需要数据分析同学",
                "requirements": [{"skills": ["data-analysis"]}],
            },
        )
        assert recruitment.status_code == 201, recruitment.text
        team = recruitment.json()
        assert other.get(f"{BASE}/recruitments/{team['id']}").json() == team
        assert other.get(f"{BASE}/recruitments").json()["items"] == [team]
        assert send(other, "/intents", kind="apply", recruitmentId=team["id"]).status_code == 401
        assert send(other, "/recruitments").status_code == 401

        second = login(other, password)
        assert second.status_code == 200, second.text
        retired_reset = other.post(
            f"{BASE}/auth/password/reset/confirm",
            headers={"Origin": origin, "X-CSRF-Token": second.headers["X-CSRF-Token"]},
        )
        assert retired_reset.status_code == 404
        with SessionLocal() as db:
            changed_password = reset_password(db, student_id)
        assert student.get(f"{BASE}/me").status_code == 401
        assert other.get(f"{BASE}/me").status_code == 401
        rejected = login(student, password)
        assert rejected.status_code == 401
        assert rejected.json()["error"]["code"] == "invalid_credentials"
        assert login(student, changed_password).status_code == 200
        csrf = student.get(f"{BASE}/me").headers["X-CSRF-Token"]
        logout = student.post(
            f"{BASE}/auth/logout", headers={"Origin": origin, "X-CSRF-Token": csrf}
        )
        assert logout.status_code == 204, logout.text
        assert student.get(f"{BASE}/me").status_code == 401

        assert login(student, changed_password).status_code == 200
        with SessionLocal() as db:
            set_account_status(db, student_id, "suspended")
        assert student.get(f"{BASE}/me").status_code == 401
        assert login(student, changed_password).status_code == 401
        assert other.get(profile_url).status_code == 404
        assert other.get(f"{BASE}/recruitments/{team['id']}").status_code == 404
        with SessionLocal() as db:
            set_account_status(db, student_id, "active")
        assert login(student, changed_password).status_code == 200
        for replacement in ("x", " " + "竞赛" * 100 + " "):
            response = student.post(
                f"{BASE}/auth/password/change",
                headers={
                    "Origin": origin,
                    "X-CSRF-Token": student.get(f"{BASE}/me").headers["X-CSRF-Token"],
                },
                json={"currentPassword": changed_password, "password": replacement},
            )
            assert response.status_code == 204, response.text
            assert login(student, replacement).status_code == 200
            changed_password = replacement


def test_admin_access_and_moderation(migrated_database, monkeypatch):
    """Exercise administrator access, moderation and account actions against MySQL."""
    from app.db.session import SessionLocal
    from app.seed import seed
    from app.services.accounts import set_admin_role, verify_account
    from app.services.common import ServiceError
    from app.services.recruitments import set_recruitment_visibility

    origin = "https://teamup.test"
    monkeypatch.setenv("TEAMUP_AUTH_MODE", "student")
    monkeypatch.setenv("TEAMUP_DEMO_MODE", "false")
    monkeypatch.setenv("TEAMUP_ALLOWED_ORIGIN", origin)
    get_settings.cache_clear()
    seed(foundation_only=True)

    def send(client, method, path, *, csrf=None, **payload):
        headers = {"Origin": origin}
        if csrf:
            headers["X-CSRF-Token"] = csrf
        return client.request(method, f"{BASE}{path}", headers=headers, json=payload)

    with TestClient(app, base_url=origin) as admin, TestClient(app, base_url=origin) as student:
        overview = f"{BASE}/admin/overview"
        assert admin.get(overview).status_code == 401
        operator_id, student_id = "00012345", "00012346"
        credentials = {"studentId": operator_id, "password": "originalPassword"}
        registered = send(admin, "POST", "/auth/register", **credentials)
        assert registered.status_code == 201
        admin_id = registered.json()["userId"]
        assert registered.json()["isAdmin"] is False
        assert admin.get(overview).status_code == 403

        with SessionLocal() as db:
            with pytest.raises(ServiceError, match="请先核验"):
                set_admin_role(db, operator_id, True)
            verify_account(db, operator_id)
            password = set_admin_role(db, operator_id, True)
        assert admin.get(f"{BASE}/me").status_code == 401
        assert send(admin, "POST", "/auth/login", **credentials).status_code == 401
        signed_in = send(admin, "POST", "/auth/login", studentId=operator_id, password=password)
        assert signed_in.status_code == 200 and signed_in.json()["isAdmin"] is True
        admin_csrf = signed_in.headers["X-CSRF-Token"]
        assert admin.get(f"{BASE}/me").json()["isAdmin"] is True
        assert (
            send(
                admin,
                "POST",
                "/auth/password/change",
                csrf=admin_csrf,
                currentPassword=password,
                password="short",
            ).status_code
            == 422
        )

        member = send(
            student, "POST", "/auth/register", studentId=student_id, password="studentPassword"
        )
        assert member.status_code == 201
        user_id = member.json()["userId"]
        student_csrf = member.headers["X-CSRF-Token"]
        account_path = f"/admin/accounts/{user_id}/actions"
        assert student.get(f"{BASE}/admin/accounts").status_code == 403
        assert (
            send(
                student, "POST", account_path, csrf=student_csrf, action="verify", reason="测试"
            ).status_code
            == 403
        )
        assert send(admin, "POST", account_path, action="verify", reason="测试").status_code == 403
        assert (
            send(
                admin, "POST", account_path, csrf=admin_csrf, action="verify", reason="  "
            ).status_code
            == 422
        )

        def account_action(action):
            return send(admin, "POST", account_path, csrf=admin_csrf, action=action, reason="测试")

        pending = admin.get(
            f"{BASE}/admin/accounts", params={"q": "0001234", "status": "unverified"}
        )
        assert pending.status_code == 200
        assert [row["studentId"] for row in pending.json()["items"]] == [student_id]
        assert account_action("verify").status_code == 200
        assert account_action("verify").status_code == 200
        assert (
            send(
                admin,
                "POST",
                f"/admin/accounts/{admin_id}/actions",
                csrf=admin_csrf,
                action="reset_password",
                reason="确认权限隔离",
            ).status_code
            == 403
        )

        profile = send(
            student,
            "PUT",
            "/me/profile",
            csrf=student_csrf,
            nickname="测试名片",
            college="统计学院",
            major="统计学",
            grade="大二",
            qq="123456789",
            contribution="负责数据分析",
            experience="仅本人可见经历",
            skills=["data-analysis"],
            publicFields={"experience": False},
        )
        assert profile.status_code == 200, profile.text
        team = send(
            student,
            "POST",
            "/recruitments",
            csrf=student_csrf,
            competition="“美赛” MCM/ICM",
            teamName="测试队伍",
            background="清洗问卷数据",
            requirements=[{"skills": ["data-analysis"]}],
        )
        assert team.status_code == 201, team.text
        team_id = team.json()["id"]
        content = admin.get(f"{BASE}/admin/profiles", params={"q": student_id})
        assert content.status_code == 200, content.text
        assert "123456789" not in content.text and "仅本人可见经历" not in content.text
        assert admin.get(overview).json()["publicProfiles"] == 1
        assert admin.get(overview).json()["publicRecruitments"] == 1

        def moderate(section, target, hidden):
            result = send(
                admin,
                "PATCH",
                f"/admin/{section}/{target}/moderation",
                csrf=admin_csrf,
                hidden=hidden,
                reason="核对公开内容",
            )
            assert result.status_code == 204, result.text

        moderate("profiles", user_id, True)
        moderate("recruitments", team_id, True)
        assert student.get(f"{BASE}/profiles/{user_id}").status_code == 404
        assert student.get(f"{BASE}/recruitments/{team_id}").status_code == 404
        assert student.get(f"{BASE}/profiles").json() == {"items": []}
        assert student.get(f"{BASE}/recruitments").json() == {"items": []}
        personal = send(
            admin, "POST", "/intents", csrf=admin_csrf, kind="personal", candidateId=user_id
        )
        assert personal.status_code == 422
        application = send(
            admin, "POST", "/intents", csrf=admin_csrf, kind="apply", recruitmentId=team_id
        )
        assert application.status_code == 404
        assert student.get(f"{BASE}/me/profile").json()["moderationHidden"] is True
        assert student.get(f"{BASE}/me/recruitments").json()["items"][0]["moderationHidden"] is True
        assert (
            send(
                student, "PATCH", "/me/profile/visibility", csrf=student_csrf, listed=False
            ).status_code
            == 200
        )
        moderate("profiles", user_id, False)
        moderate("recruitments", team_id, False)
        assert student.get(f"{BASE}/profiles/{user_id}").status_code == 404
        assert student.get(f"{BASE}/recruitments/{team_id}").status_code == 200

        assert account_action("suspend").status_code == 200
        assert student.get(f"{BASE}/me").status_code == 401
        assert student.get(f"{BASE}/recruitments/{team_id}").status_code == 404
        # A publication request may already have passed authentication before suspension.
        with SessionLocal() as db, pytest.raises(ServiceError) as blocked:
            set_recruitment_visibility(db, user_id, team_id, True)
        assert blocked.value.status == 403
        assert account_action("restore").status_code == 200
        assert student.get(f"{BASE}/recruitments/{team_id}").status_code == 404
        reset = account_action("reset_password")
        assert reset.status_code == 200
        temporary = reset.json()["temporaryPassword"]
        assert temporary and reset.headers["cache-control"] == "no-store"
        assert (
            send(
                student, "POST", "/auth/login", studentId=student_id, password="studentPassword"
            ).status_code
            == 401
        )
        assert (
            send(
                student, "POST", "/auth/login", studentId=student_id, password=temporary
            ).status_code
            == 200
        )
        audit = admin.get(f"{BASE}/admin/audit")
        assert audit.status_code == 200 and temporary not in audit.text
        records = audit.json()["items"]
        reset_event = next(row for row in records if row["action"] == "password_reset")
        assert reset_event["actorStudentId"] == operator_id
        assert reset_event["targetReference"] == student_id
        assert "admin_granted" in {row["action"] for row in records}
        assert (
            sum(
                row["action"] == "verified" and row["reason"] == "测试"
                for row in audit.json()["items"]
            )
            == 1
        )

        with SessionLocal() as db:
            set_admin_role(db, operator_id, False)
        assert admin.get(overview).status_code == 401
        revoked = send(admin, "POST", "/auth/login", studentId=operator_id, password=password)
        assert revoked.status_code == 200 and revoked.json()["isAdmin"] is False
        assert admin.get(overview).status_code == 403


def publish(client, team_name):
    response = post(
        client,
        "/recruitments",
        competition="  “美赛” MCM/ICM  ",
        teamName=team_name,
        openings="1",
        requirements=[{"skills": ["data-analysis", "data-analysis"]}],
        background="负责清洗问卷数据",
    )
    assert response.status_code == 201, response.text
    assert response.json()["skills"] == ["data-analysis"]
    assert response.json()["competition"] == "“美赛” MCM/ICM"
    assert response.json()["createdAt"].endswith("Z")
    return response.json()["id"]


def test_p0_workflow_and_concurrent_intents(migrated_database):
    from app.seed import seed

    seed()
    with TestClient(app) as captain, TestClient(app) as candidate, TestClient(app) as third:
        assert captain.get(f"{BASE}/health/ready").status_code == 200
        assert len(captain.get(f"{BASE}/recruitments").json()["items"]) == 2
        assert len(captain.get(f"{BASE}/profiles").json()["items"]) == 3
        captain_id = start_session(captain, CAPTAIN)
        candidate_id = start_session(candidate, FIRST)
        third_id = start_session(third, THIRD)

        invalid_origin = captain.post(
            f"{BASE}/demo/session",
            headers={"Origin": "https://other.example"},
            json={"persona": CAPTAIN},
        )
        assert invalid_origin.status_code == 403
        assert "set-cookie" not in invalid_origin.headers
        invalid_post = post(
            captain,
            "/recruitments",
            competition="   ",
            teamName="试填",
            openings=0,
            skills=[],
            task="试填",
        )
        assert invalid_post.status_code == 422
        assert "openings" in invalid_post.json()["error"]["fields"]

        response = candidate.put(
            f"{BASE}/me/profile",
            headers={"Origin": ORIGIN},
            json={
                "skills": ["data-analysis", "data-visualization"],
                "contribution": "  清理和分析问卷数据  ",
                "major": "统计学",
                "college": "统计学院",
                "grade": "大二",
                "qq": candidate.get(f"{BASE}/me/profile").json()["qq"],
                "competitionIntent": "  想参加数学建模比赛  ",
                "projects": [
                    {
                        "competition": "  数学建模校赛  ",
                        "role": "数据分析",
                        "award": "二等奖",
                        "description": "负责清洗问卷数据",
                    }
                ],
                "experience": "隐藏的虚构经历",
                "publicFields": {
                    "qq": False,
                    "college": False,
                    "major": False,
                    "grade": False,
                    "experience": False,
                    "competitionIntent": False,
                },
            },
        )
        assert response.status_code == 200, response.text
        assert response.json()["experience"] == "隐藏的虚构经历"
        assert response.json()["contribution"] == "清理和分析问卷数据"
        public = captain.get(f"{BASE}/profiles/{candidate_id}").json()
        hidden = {"college", "major", "grade"}
        assert hidden.isdisjoint(public)
        profiles = captain.get(f"{BASE}/profiles", params={"skill": "data-analysis"})
        assert profiles.status_code == 200
        summary = next(item for item in profiles.json()["items"] if item["userId"] == candidate_id)
        assert hidden.isdisjoint(summary)
        assert "competitionIntent" not in public
        own = candidate.get(f"{BASE}/me/profile").json()
        assert own["college"] == "统计学院"
        assert own["major"] == "统计学"
        assert own["grade"] == "大二"
        assert all(not own["publicFields"][field] for field in hidden)
        own["publicFields"].update(dict.fromkeys(hidden, True))
        assert own["competitionIntent"] == "想参加数学建模比赛"
        assert {"projects", "experience"}.isdisjoint(public)
        assert own["projects"][0]["competition"] == "数学建模校赛"
        assert own["projects"][0]["award"] == "二等奖"
        own["publicFields"]["experience"] = True
        own.pop("userId")
        own.pop("evidenceIds")
        own.pop("listed")
        own["publicFields"]["competitionIntent"] = True
        updated = candidate.put(f"{BASE}/me/profile", headers={"Origin": ORIGIN}, json=own)
        assert updated.status_code == 200, updated.text
        public = captain.get(f"{BASE}/profiles/{candidate_id}").json()
        assert public["competitionIntent"] == "想参加数学建模比赛"
        assert public["projects"] == own["projects"]
        assert public["college"] == "统计学院"
        assert public["major"] == "统计学"
        assert public["grade"] == "大二"
        assert {"qq", "counterpartQq"}.isdisjoint(public)
        matches = captain.get(f"{BASE}/profiles", params={"skill": "data-analysis"}).json()["items"]
        summary = {key: value for key, value in public.items() if key != "evidenceIds"}
        assert summary in matches
        tagged = captain.get(f"{BASE}/profiles", params={"skill": "data-visualization"}).json()
        assert summary in tagged["items"]

        recruitment = publish(captain, "数学建模队")
        assert any(
            item["id"] == recruitment
            for item in candidate.get(
                f"{BASE}/recruitments", params={"skill": "data-analysis"}
            ).json()["items"]
        )
        application = {"kind": "apply", "recruitmentId": recruitment}
        too_long = post(candidate, "/intents", **application, message="字" * 301)
        assert too_long.status_code == 422
        application["message"] = "  我可以清洗问卷数据。  "
        sent = post(candidate, "/intents", **application)
        assert sent.status_code == 201, sent.text
        assert sent.json()["status"] == "pending"
        assert "message" not in sent.json()
        assert sent.json()["ownerId"] == captain_id
        assert sent.json()["teamName"] == "数学建模队"
        assert sent.json()["counterpartNickname"] == captain.get(f"{BASE}/me").json()["nickname"]
        received = captain.get(f"{BASE}/me/intents").json()["items"][0]
        assert received["teamName"] == "数学建模队"
        assert "message" not in received
        assert received["counterpartNickname"] == candidate.get(f"{BASE}/me").json()["nickname"]
        detail = f"{BASE}/intents/{sent.json()['id']}"
        assert captain.get(detail).json()["message"] == "我可以清洗问卷数据。"
        assert candidate.get(detail).json()["message"] == "我可以清洗问卷数据。"
        assert (
            post(candidate, "/intents", **{**application, "message": "重复提交"}).status_code == 200
        )
        assert captain.get(detail).json()["message"] == "我可以清洗问卷数据。"
        response_path = f"/intents/{sent.json()['id']}/response"
        assert post(candidate, response_path, decision="accepted").status_code == 403
        assert captain.get(detail).json()["canRespond"] is True
        assert all(
            "counterpartQq" not in client.get(detail).json() for client in [captain, candidate]
        )
        assert third.get(detail).status_code == 404
        assert third.get(f"{BASE}/me/intents").json() == {"items": []}

        assert post(captain, response_path, decision="accepted").status_code == 200
        assert post(captain, response_path, decision="accepted").status_code == 200
        assert post(captain, response_path, decision="declined").status_code == 409
        for client in [captain, candidate]:
            accepted = client.get(detail)
            assert accepted.json()["counterpartQq"].startswith("DEMO-QQ-")
            assert accepted.json()["respondedAt"].endswith("Z")
            assert "no-store" in accepted.headers["cache-control"]
            assert "counterpartQq" not in client.get(f"{BASE}/me/intents").json()["items"][0]
        assert (
            captain.get(detail).json()["counterpartQq"]
            != candidate.get(detail).json()["counterpartQq"]
        )
        assert third.get(detail).status_code == 404
        assert captain.get(f"{BASE}/recruitments/{recruitment}").json()["openings"] == "1"
        assert post(candidate, "/intents", **application).status_code == 200

        invitation = {"kind": "invite", "recruitmentId": recruitment, "candidateId": third_id}
        assert post(candidate, "/intents", **invitation).status_code == 403
        invited = post(captain, "/intents", **invitation)
        assert invited.status_code == 201, invited.text
        invite_id = invited.json()["id"]
        assert post(third, f"/intents/{invite_id}/response", decision="declined").status_code == 200
        duplicate = post(captain, "/intents", **invitation)
        assert duplicate.status_code == 200
        assert duplicate.json()["id"] == invite_id
        assert duplicate.json()["status"] == "declined"
        assert "counterpartQq" not in captain.get(f"{BASE}/intents/{invite_id}").json()

        team_path = f"{BASE}/recruitments/{recruitment}"
        visibility_path = f"{team_path}/visibility"
        origin = {"Origin": ORIGIN}
        original_team = captain.get(team_path).json()
        assert candidate.get(f"{BASE}/me/recruitments").json() == {"items": []}
        assert (
            candidate.patch(
                visibility_path, headers=origin, json={"isPublished": False}
            ).status_code
            == 403
        )
        archived = captain.patch(visibility_path, headers=origin, json={"isPublished": False})
        assert archived.status_code == 200 and archived.json()["isPublished"] is False
        assert candidate.get(team_path).status_code == 404
        assert recruitment not in {
            row["id"] for row in candidate.get(f"{BASE}/recruitments").json()["items"]
        }
        assert post(candidate, "/intents", **application).status_code == 409
        assert candidate.get(detail).json()["status"] == "accepted"
        assert any(
            row["id"] == recruitment and not row["isPublished"]
            for row in captain.get(f"{BASE}/me/recruitments").json()["items"]
        )
        draft = {
            "competition": original_team["competition"],
            "teamName": "重新整理后的招募",
            "openings": "2–4人",
            "background": "需要分别负责数据和可视化",
            "requirements": [{"skills": ["data-analysis"]}, {"skills": ["data-visualization"]}],
        }
        assert candidate.put(team_path, headers=origin, json=draft).status_code == 403
        edited = captain.put(team_path, headers=origin, json=draft)
        assert edited.status_code == 200, edited.text
        assert edited.json()["teamNumber"] == original_team["teamNumber"]
        assert edited.json()["isPublished"] is False
        restored = captain.patch(visibility_path, headers=origin, json={"isPublished": True})
        assert restored.status_code == 200 and restored.json()["isPublished"] is True
        assert candidate.get(team_path).json()["teamName"] == draft["teamName"]
        assert candidate.get(detail).json()["teamName"] == draft["teamName"]

        other = publish(captain, "并发验收队")
        barrier = Barrier(2, timeout=10)

        def create_at_once(client, payload):
            barrier.wait()
            return post(client, "/intents", recruitmentId=other, **payload)

        with ThreadPoolExecutor(max_workers=2) as executor:
            apply = executor.submit(create_at_once, candidate, {"kind": "apply"})
            invite = executor.submit(
                create_at_once, captain, {"kind": "invite", "candidateId": candidate_id}
            )
            concurrent = [apply.result(), invite.result()]
        assert sorted(result.status_code for result in concurrent) == [200, 201]
        assert len({result.json()["id"] for result in concurrent}) == 1
        assert len({result.json()["kind"] for result in concurrent}) == 1
        race_winner = next(result.json() for result in concurrent if result.status_code == 201)
        recipient = captain if race_winner["kind"] == "apply" else candidate
        with TestClient(app) as second_recipient:
            start_session(second_recipient, CAPTAIN if race_winner["kind"] == "apply" else FIRST)
            accept_path = f"/intents/{race_winner['id']}/response"

            def respond_at_once(client, decision):
                barrier.wait()
                return post(client, accept_path, decision=decision)

            with ThreadPoolExecutor(max_workers=2) as executor:
                accept = executor.submit(respond_at_once, recipient, "accepted")
                decline = executor.submit(respond_at_once, second_recipient, "declined")
                decisions = [accept.result(), decline.result()]
            assert sorted(result.status_code for result in decisions) == [200, 409]
            assert recipient.get(f"{BASE}/intents/{race_winner['id']}").json()["status"] == next(
                result.json()["status"] for result in decisions if result.status_code == 200
            )

        seed()
        assert candidate.get(f"{BASE}/me/profile").json()["experience"] == "隐藏的虚构经历"
        assert captain.get(detail).json()["status"] == "accepted"
        assert len(captain.get(f"{BASE}/recruitments").json()["items"]) == 4


def test_personal_high_five_and_profile_visibility(migrated_database):
    """Keep personal pairs unique and exchange hidden QQ only after acceptance."""
    from app.seed import seed

    seed()
    with TestClient(app) as first, TestClient(app) as second, TestClient(app) as third:
        first_id = start_session(first, FIRST)
        second_id = start_session(second, THIRD)
        start_session(third, CAPTAIN)
        profile_path = f"{BASE}/profiles/{second_id}"
        own_path = f"{BASE}/me/profile"
        origin = {"Origin": ORIGIN}
        own = second.get(own_path).json()
        assert own["listed"] and first.get(profile_path).json()["qq"] == own["qq"]
        profile = {
            key: value
            for key, value in own.items()
            if key not in {"userId", "listed", "evidenceIds"}
        }
        profile["publicFields"]["qq"] = False
        profile["customSkills"] = ["Python 自动化"]
        invalid = second.put(own_path, headers=origin, json={**profile, "qq": ""})
        assert invalid.status_code == 422
        assert second.put(own_path, headers=origin, json=profile).status_code == 200
        public_profile = first.get(profile_path).json()
        assert "qq" not in public_profile
        assert public_profile["customSkills"] == ["Python 自动化"]
        for parameter in ("skill", "search"):
            results = first.get(f"{BASE}/profiles", params={parameter: "Python 自动化"}).json()[
                "items"
            ]
            assert all(item["userId"] != second_id for item in results)
        for term in ("编程", "代码", "开发"):
            assert second_id in {
                item["userId"]
                for item in first.get(f"{BASE}/profiles", params={"skill": term}).json()["items"]
            }

        assert second.patch(
            own_path + "/visibility", headers=origin, json={"listed": False}
        ).json() == {"listed": False}
        assert first.get(profile_path).status_code == 404
        assert all(
            item["userId"] != second_id for item in first.get(f"{BASE}/profiles").json()["items"]
        )
        assert second.get(own_path).json()["qq"] == own["qq"]
        assert post(first, "/intents", kind="personal", candidateId=second_id).status_code == 422
        assert (
            second.patch(
                own_path + "/visibility", headers=origin, json={"listed": True}
            ).status_code
            == 200
        )
        assert post(first, "/intents", kind="personal", candidateId=first_id).status_code == 422

        barrier = Barrier(2, timeout=10)

        def high_five(client, candidate_id, note):
            """Start both requests together to verify pair uniqueness."""
            barrier.wait()
            return post(client, "/intents", kind="personal", candidateId=candidate_id, message=note)

        with ThreadPoolExecutor(max_workers=2) as executor:
            sent = executor.submit(high_five, first, second_id, "甲的附言")
            reverse = executor.submit(high_five, second, first_id, "乙的附言")
            responses = [sent.result(), reverse.result()]

        assert sorted(response.status_code for response in responses) == [200, 201]
        created = next(response.json() for response in responses if response.status_code == 201)
        assert {response.json()["id"] for response in responses} == {created["id"]}
        assert "recruitmentId" not in created and "ownerId" not in created
        sender, recipient = (first, second) if created["senderId"] == first_id else (second, first)
        original_message = "甲的附言" if sender is first else "乙的附言"
        path = f"/intents/{created['id']}"
        assert recipient.get(BASE + path).json()["canRespond"]
        assert recipient.get(BASE + path).json()["message"] == original_message
        assert "counterpartQq" not in recipient.get(BASE + path).json()
        assert third.get(BASE + path).status_code == 404
        assert post(sender, path + "/response", decision="accepted").status_code == 403
        assert (
            post(recipient, path + "/response", decision="accepted", message="字" * 301).status_code
            == 422
        )
        assert (
            post(
                recipient, path + "/response", decision="accepted", message="  可以聊聊！  "
            ).status_code
            == 200
        )
        assert (
            post(recipient, path + "/response", decision="accepted", message="重复回应").status_code
            == 200
        )
        assert (
            post(recipient, path + "/response", decision="declined", message="相反回应").status_code
            == 409
        )
        for client in (first, second):
            detail = client.get(BASE + path).json()
            assert detail["message"] == original_message
            assert detail["responseMessage"] == "可以聊聊！"
            assert detail["counterpartQq"].startswith("DEMO-QQ-")
            summary = client.get(f"{BASE}/me/intents").json()["items"][0]
            assert {"message", "responseMessage", "counterpartQq"}.isdisjoint(summary)
        assert first.get(BASE + path).json()["counterpartQq"] == own["qq"]
