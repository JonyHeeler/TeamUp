import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url

from app.config import get_settings
from app.main import app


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
    monkeypatch.setenv("TEAMUP_ALLOWED_ORIGIN", "http://127.0.0.1:5180")
    get_settings.cache_clear()
    try:
        with TestClient(app) as client:
            assert client.get("/api/v1/health/ready").status_code == 503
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
