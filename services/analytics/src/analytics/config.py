import os
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final

EMBEDDERS: Final = ("fake", "fastembed")
VECTOR_STORES: Final = ("memory", "pgvector")


class ConfigError(Exception):
    """Invalid or unavailable configuration; the message names the variable."""


@dataclass(frozen=True)
class Settings:
    embedder: str
    vector_store: str


def _read(env: Mapping[str, str], name: str, allowed: tuple[str, ...]) -> str:
    raw = env.get(name)
    if raw is None or not raw.strip():
        raise ConfigError(f"{name} is required (one of: {', '.join(allowed)})")
    value = raw.strip()
    if value not in allowed:
        raise ConfigError(f"{name} has unknown value {value!r} (one of: {', '.join(allowed)})")
    return value


def load_settings(env: Mapping[str, str] | None = None) -> Settings:
    source = os.environ if env is None else env
    return Settings(
        embedder=_read(source, "EMBEDDER", EMBEDDERS),
        vector_store=_read(source, "VECTOR_STORE", VECTOR_STORES),
    )
