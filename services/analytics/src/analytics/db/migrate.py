"""Plain-SQL migration runner (ADR-008). No migration framework.

Works with any DB-API 2.0 style connection (cursor/execute/fetchall/commit/
rollback) that is NOT in autocommit mode, e.g. a psycopg connection.
"""

from __future__ import annotations

import os
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import Any

DEFAULT_MIGRATIONS_DIR = Path(__file__).resolve().parents[3] / "migrations"

_CREATE_TABLE = (
    "CREATE TABLE IF NOT EXISTS schema_migrations ("
    "filename text PRIMARY KEY, "
    "applied_at timestamptz NOT NULL DEFAULT now())"
)


class MigrationError(RuntimeError):
    """A migration failed; the message names the file. The file was rolled back."""

    def __init__(self, filename: str, cause: BaseException) -> None:
        super().__init__(f"migration {filename} failed: {cause}")
        self.filename = filename


def run_migrations(conn: Any, migrations_dir: Path | None = None) -> list[str]:
    """Apply unapplied *.sql files in lexical order, one transaction per file.

    Returns the filenames applied in this call. Raises MigrationError on the
    first failure, after rolling that file back. Raises ValueError if the
    connection is in autocommit mode (per-file transactions would not hold).
    """
    directory = migrations_dir or DEFAULT_MIGRATIONS_DIR
    if not directory.is_dir():
        raise FileNotFoundError(f"migrations directory not found: {directory}")
    if getattr(conn, "autocommit", False):
        raise ValueError("run_migrations requires a non-autocommit connection")
    files = sorted(directory.glob("*.sql"), key=lambda p: p.name)

    cur = conn.cursor()
    cur.execute(_CREATE_TABLE)
    conn.commit()
    cur.execute("SELECT filename FROM schema_migrations")
    applied = {row[0] for row in cur.fetchall()}
    conn.commit()

    done: list[str] = []
    for path in files:
        if path.name in applied:
            continue
        try:
            cur.execute(path.read_text(encoding="utf-8"))
            cur.execute(
                "INSERT INTO schema_migrations (filename, applied_at) VALUES (%s, now())",
                (path.name,),
            )
            conn.commit()
        except Exception as exc:
            try:
                conn.rollback()
            except Exception:
                pass  # keep the original error and filename
            raise MigrationError(path.name, exc) from exc
        done.append(path.name)
    return done


def run_startup_migrations(
    connect: Callable[[], Any],
    env: Mapping[str, str] | None = None,
    migrations_dir: Path | None = None,
) -> list[str]:
    """Run migrations only when VECTOR_STORE=pgvector; never connects otherwise.

    VECTOR_STORE must be 'memory' (default) or 'pgvector'; anything else raises
    ValueError rather than silently skipping the schema.
    """
    environ = os.environ if env is None else env
    store = environ.get("VECTOR_STORE", "memory")
    if store not in ("memory", "pgvector"):
        raise ValueError(f"VECTOR_STORE must be 'memory' or 'pgvector', got {store!r}")
    if store != "pgvector":
        return []
    conn = connect()
    try:
        return run_migrations(conn, migrations_dir)
    finally:
        conn.close()
