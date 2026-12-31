import pytest
from fastapi.testclient import TestClient

from analytics import main
from analytics.config import Settings
from analytics.db.migrate import MigrationError
from analytics.deps import build_container


def _allow_pgvector_startup(monkeypatch):
    # LW-178 (AC-4): selecting pgvector fails config validation until the pgvector store
    # (T6) is merged. These tests only exercise the migration hook, so the container is
    # built from in-memory implementations.
    monkeypatch.setattr(
        main,
        "build_container",
        lambda _settings: build_container(Settings(embedder="fake", vector_store="memory")),
    )


def test_memory_never_connects(monkeypatch):
    monkeypatch.setenv("EMBEDDER", "fake")
    monkeypatch.setenv("VECTOR_STORE", "memory")

    def boom():
        raise AssertionError("connect must not be called")

    monkeypatch.setattr(main.connection, "connect_from_env", boom)
    with TestClient(main.app):
        pass


def test_default_never_connects(monkeypatch):
    # VECTOR_STORE is now required (AC-4); an unset value fails startup before any connect.
    monkeypatch.setenv("EMBEDDER", "fake")
    monkeypatch.delenv("VECTOR_STORE", raising=False)
    monkeypatch.setattr(
        main.connection, "connect_from_env", lambda: pytest.fail("must not connect")
    )
    with pytest.raises(Exception, match="VECTOR_STORE"), TestClient(main.app):
        pass


def test_pgvector_runs_migrations_at_startup(monkeypatch):
    monkeypatch.setenv("EMBEDDER", "fake")
    monkeypatch.setenv("VECTOR_STORE", "pgvector")
    _allow_pgvector_startup(monkeypatch)
    calls = []

    def fake_run(connect):
        calls.append(connect)
        return []

    monkeypatch.setattr(main, "run_startup_migrations", fake_run)
    with TestClient(main.app):
        pass
    assert calls == [main.connection.connect_from_env]


def test_migration_failure_stops_startup(monkeypatch):
    monkeypatch.setenv("EMBEDDER", "fake")
    monkeypatch.setenv("VECTOR_STORE", "pgvector")
    _allow_pgvector_startup(monkeypatch)

    def fail(connect):
        raise MigrationError("001_retrieval.sql", RuntimeError("boom"))

    monkeypatch.setattr(main, "run_startup_migrations", fail)
    with pytest.raises(MigrationError, match="001_retrieval.sql"):
        with TestClient(main.app):
            pass
