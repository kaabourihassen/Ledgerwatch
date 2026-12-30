import asyncio

import asyncpg
import pytest
from fastapi.testclient import TestClient

from analytics.health import HealthDeps, check_dependencies
from analytics.main import app

URL = "postgresql://u:pw@h:5432/d"
SQL = "SELECT 1 FROM pg_extension WHERE extname='vector'"


class FakeConn:
    def __init__(self, row=None, error: Exception | None = None) -> None:
        self.row = row
        self.error = error
        self.closed = False
        self.sql: str | None = None

    async def fetchrow(self, sql: str):
        self.sql = sql
        if self.error:
            raise self.error
        return self.row

    async def close(self, timeout: float | None = None) -> None:
        self.closed = True

    def terminate(self) -> None:
        self.closed = True


def patch_connect(
    monkeypatch: pytest.MonkeyPatch, conn: FakeConn | Exception, seen: list | None = None
) -> None:
    async def connect(url: str, timeout: float | None = None):
        if seen is not None:
            seen.append(url)
        if isinstance(conn, Exception):
            raise conn
        return conn

    monkeypatch.setattr(asyncpg, "connect", connect)


def run_check() -> HealthDeps:
    return asyncio.run(check_dependencies(URL))


def test_row_returned_is_ok(monkeypatch: pytest.MonkeyPatch) -> None:
    conn = FakeConn(row=(1,))
    patch_connect(monkeypatch, conn)
    assert run_check() == HealthDeps(postgres="ok", pgvector="ok")
    assert conn.sql == SQL
    assert conn.closed


def test_no_row_is_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    conn = FakeConn(row=None)
    patch_connect(monkeypatch, conn)
    assert run_check() == HealthDeps(postgres="ok", pgvector="missing")
    assert conn.closed


@pytest.mark.parametrize("err", [OSError("x"), asyncio.TimeoutError(), asyncpg.PostgresError("x")])
def test_connect_error_is_down(monkeypatch: pytest.MonkeyPatch, err: Exception) -> None:
    patch_connect(monkeypatch, err)
    assert run_check() == HealthDeps(postgres="down", pgvector="down")


def test_query_error_is_down_and_closes(monkeypatch: pytest.MonkeyPatch) -> None:
    conn = FakeConn(error=asyncpg.PostgresError("x"))
    patch_connect(monkeypatch, conn)
    assert run_check() == HealthDeps(postgres="down", pgvector="down")
    assert conn.closed


def test_configured_url_reaches_check(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[str] = []
    patch_connect(monkeypatch, FakeConn(row=(1,)), seen)
    monkeypatch.setenv("DATABASE_URL", URL)
    with TestClient(app) as client:
        r = client.get("/healthz")
    assert r.status_code == 200
    assert seen == [URL]
