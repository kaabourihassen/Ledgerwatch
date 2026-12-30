"""Postgres connection factory for startup migrations.

The driver is imported lazily so VECTOR_STORE=memory never needs it. No driver
is declared in pyproject.toml yet (new dependency needs PO approval); with
VECTOR_STORE=pgvector and no driver installed, startup fails with a clear error.
"""

from __future__ import annotations

import os
from typing import Any


def connect_from_env() -> Any:
    """Open a non-autocommit connection using DATABASE_URL."""
    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        raise RuntimeError("DATABASE_URL must be set when VECTOR_STORE=pgvector")
    try:
        import psycopg  # type: ignore[import-not-found,unused-ignore]
    except ImportError as exc:
        raise RuntimeError(
            "VECTOR_STORE=pgvector requires the 'psycopg' driver, which is not installed"
        ) from exc
    return psycopg.connect(dsn, autocommit=False)
