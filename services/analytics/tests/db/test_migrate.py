from pathlib import Path

import pytest

from analytics.db.migrate import MigrationError, run_migrations, run_startup_migrations


class FakeConn:
    def __init__(self, applied=(), fail_on=None):
        self.applied = set(applied)
        self.fail_on = fail_on
        self.log: list[str] = []
        self.closed = False
        self._pending: list[str] = []
        self._last_select = False

    def cursor(self):
        return self

    def execute(self, sql, params=None):
        if sql.startswith("CREATE TABLE IF NOT EXISTS schema_migrations"):
            self.log.append("create-table")
        elif sql.startswith("SELECT filename"):
            self._last_select = True
        elif sql.startswith("INSERT INTO schema_migrations"):
            self._pending.append(params[0])
        else:
            if self.fail_on and self.fail_on in sql:
                raise RuntimeError("boom")
            self.log.append(f"sql:{sql.strip()}")

    def fetchall(self):
        return [(f,) for f in sorted(self.applied)]

    def commit(self):
        self.applied.update(self._pending)
        if self._pending:
            self.log.append(f"commit:{','.join(self._pending)}")
        self._pending = []

    def rollback(self):
        self._pending = []
        self.log.append("rollback")

    def close(self):
        self.closed = True


def make_dir(tmp_path: Path, files: dict[str, str]) -> Path:
    for name, body in files.items():
        (tmp_path / name).write_text(body)
    return tmp_path


def test_applies_in_lexical_order_one_commit_per_file(tmp_path):
    d = make_dir(tmp_path, {"002_b.sql": "B", "001_a.sql": "A", "010_c.sql": "C"})
    conn = FakeConn()
    assert run_migrations(conn, d) == ["001_a.sql", "002_b.sql", "010_c.sql"]
    sql = [e for e in conn.log if e.startswith("sql:")]
    assert sql == ["sql:A", "sql:B", "sql:C"]
    commits = [e for e in conn.log if e.startswith("commit:")]
    assert commits == ["commit:001_a.sql", "commit:002_b.sql", "commit:010_c.sql"]


def test_skips_applied(tmp_path):
    d = make_dir(tmp_path, {"001_a.sql": "A", "002_b.sql": "B"})
    conn = FakeConn(applied={"001_a.sql"})
    assert run_migrations(conn, d) == ["002_b.sql"]
    assert "sql:A" not in conn.log
    assert run_migrations(conn, d) == []


def test_failure_rolls_back_and_names_file(tmp_path):
    d = make_dir(tmp_path, {"001_a.sql": "A", "002_b.sql": "BAD", "003_c.sql": "C"})
    conn = FakeConn(fail_on="BAD")
    with pytest.raises(MigrationError, match=r"002_b\.sql") as ei:
        run_migrations(conn, d)
    assert ei.value.filename == "002_b.sql"
    assert "rollback" in conn.log
    assert conn.applied == {"001_a.sql"}
    assert "sql:C" not in conn.log


def test_memory_store_never_invokes_runner(tmp_path):
    def connect():
        raise AssertionError("must not connect")

    assert run_startup_migrations(connect, env={"VECTOR_STORE": "memory"}) == []
    assert run_startup_migrations(connect, env={}) == []


def test_pgvector_runs_and_closes(tmp_path):
    d = make_dir(tmp_path, {"001_a.sql": "A"})
    conn = FakeConn()
    out = run_startup_migrations(lambda: conn, env={"VECTOR_STORE": "pgvector"}, migrations_dir=d)
    assert out == ["001_a.sql"]
    assert conn.closed


def test_rollback_failure_still_reports_filename(tmp_path):
    d = make_dir(tmp_path, {"001_a.sql": "BAD"})
    conn = FakeConn(fail_on="BAD")

    def bad_rollback():
        raise RuntimeError("connection lost")

    conn.rollback = bad_rollback
    with pytest.raises(MigrationError, match=r"001_a\.sql"):
        run_migrations(conn, d)


def test_startup_failure_propagates_and_closes(tmp_path):
    d = make_dir(tmp_path, {"001_a.sql": "BAD"})
    conn = FakeConn(fail_on="BAD")
    with pytest.raises(MigrationError, match=r"001_a\.sql"):
        run_startup_migrations(lambda: conn, env={"VECTOR_STORE": "pgvector"}, migrations_dir=d)
    assert conn.closed


def test_missing_migrations_dir_is_an_error(tmp_path):
    with pytest.raises(FileNotFoundError):
        run_migrations(FakeConn(), tmp_path / "nope")


def test_default_dir_contains_001():
    from analytics.db.migrate import DEFAULT_MIGRATIONS_DIR

    assert (DEFAULT_MIGRATIONS_DIR / "001_retrieval.sql").is_file()


def test_unexpected_vector_store_is_rejected():
    def connect():
        raise AssertionError("must not connect")

    with pytest.raises(ValueError, match="VECTOR_STORE"):
        run_startup_migrations(connect, env={"VECTOR_STORE": "PGVECTOR"})


def test_autocommit_connection_is_rejected(tmp_path):
    conn = FakeConn()
    conn.autocommit = True
    with pytest.raises(ValueError, match="autocommit"):
        run_migrations(conn, make_dir(tmp_path, {"001_a.sql": "A"}))
    assert conn.log == []
