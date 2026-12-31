import pytest
from fastapi.testclient import TestClient

from analytics import main
from analytics.db.migrate import MigrationError


def test_memory_never_connects(monkeypatch):
    monkeypatch.setenv("VECTOR_STORE", "memory")

    def boom():
        raise AssertionError("connect must not be called")

    monkeypatch.setattr(main.connection, "connect_from_env", boom)
    with TestClient(main.app):
        pass


def test_default_never_connects(monkeypatch):
    monkeypatch.delenv("VECTOR_STORE", raising=False)
    monkeypatch.setattr(
        main.connection, "connect_from_env", lambda: pytest.fail("must not connect")
    )
    with TestClient(main.app):
        pass


def test_pgvector_runs_migrations_at_startup(monkeypatch):
    monkeypatch.setenv("VECTOR_STORE", "pgvector")
    calls = []

    def fake_run(connect):
        calls.append(connect)
        return []

    monkeypatch.setattr(main, "run_startup_migrations", fake_run)
    with TestClient(main.app):
        pass
    assert calls == [main.connection.connect_from_env]


def test_migration_failure_stops_startup(monkeypatch):
    monkeypatch.setenv("VECTOR_STORE", "pgvector")

    def fail(connect):
        raise MigrationError("001_retrieval.sql", RuntimeError("boom"))

    monkeypatch.setattr(main, "run_startup_migrations", fail)
    with pytest.raises(MigrationError, match="001_retrieval.sql"):
        with TestClient(main.app):
            pass
