import os
from dataclasses import dataclass


class ConfigError(RuntimeError):
    """Raised at startup when required configuration is missing."""


@dataclass(frozen=True)
class Settings:
    database_url: str = ""

    def __repr__(self) -> str:  # never expose the connection string
        return "Settings(database_url=<redacted>)"


def load_settings(environ: "os._Environ[str] | dict[str, str] | None" = None) -> Settings:
    env = os.environ if environ is None else environ
    value = env.get("DATABASE_URL", "").strip()
    if not value:
        raise ConfigError("DATABASE_URL is required but is not set")
    return Settings(database_url=value)
