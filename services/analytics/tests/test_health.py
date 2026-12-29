import pytest
from fastapi.testclient import TestClient

from analytics.health import HealthDeps, get_health_check
from analytics.main import app
from analytics.settings import ConfigError, load_settings


def client_with(deps: HealthDeps | Exception) -> TestClient:
    async def fake_check():
        async def run() -> HealthDeps:
            if isinstance(deps, Exception):
                raise deps
            return deps

        return run

    app.dependency_overrides[get_health_check] = fake_check
    return TestClient(app)


@pytest.fixture(autouse=True)
def _clear_overrides():
    yield
    app.dependency_overrides.clear()


def test_healthz_ok() -> None:
    r = client_with(HealthDeps(postgres="ok", pgvector="ok")).get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "deps": {"postgres": "ok", "pgvector": "ok"}}


def test_healthz_postgres_down() -> None:
    r = client_with(HealthDeps(postgres="down", pgvector="down")).get("/healthz")
    assert r.status_code == 503
    assert r.json()["deps"]["postgres"] == "down"
    assert r.json()["status"] != "ok"


def test_healthz_pgvector_missing() -> None:
    r = client_with(HealthDeps(postgres="ok", pgvector="missing")).get("/healthz")
    assert r.status_code == 503
    assert r.json()["deps"] == {"postgres": "ok", "pgvector": "missing"}


def test_healthz_check_raises_is_503() -> None:
    r = client_with(RuntimeError("boom")).get("/healthz")
    assert r.status_code == 503
    assert r.json()["deps"]["postgres"] == "down"


def test_missing_database_url_names_variable() -> None:
    with pytest.raises(ConfigError, match="DATABASE_URL"):
        load_settings({})


def test_startup_without_database_url_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with pytest.raises(ConfigError, match="DATABASE_URL"):
        with TestClient(app):
            pass


def test_settings_never_print_connection_string() -> None:
    url = "postgresql://u:secret@h:5432/d"
    s = load_settings({"DATABASE_URL": url})
    assert s.database_url == url
    assert "secret" not in repr(s)
