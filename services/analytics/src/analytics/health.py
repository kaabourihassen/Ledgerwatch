import asyncio
from collections.abc import Awaitable, Callable

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

CHECK_TIMEOUT_SECONDS = 3.0


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class HealthDeps(CamelModel):
    postgres: str
    pgvector: str


class HealthResponse(CamelModel):
    status: str
    deps: HealthDeps


HealthCheck = Callable[[], Awaitable[HealthDeps]]


async def check_dependencies(database_url: str) -> HealthDeps:
    """Check Postgres reachability and the pgvector extension."""
    import asyncpg

    try:
        conn = await asyncpg.connect(database_url, timeout=CHECK_TIMEOUT_SECONDS)
    except (OSError, asyncio.TimeoutError, asyncpg.PostgresError, asyncpg.InterfaceError):
        return HealthDeps(postgres="down", pgvector="down")
    try:
        row = await asyncio.wait_for(
            conn.fetchrow("SELECT 1 FROM pg_extension WHERE extname='vector'"),
            CHECK_TIMEOUT_SECONDS,
        )
    except (OSError, asyncio.TimeoutError, asyncpg.PostgresError, asyncpg.InterfaceError):
        return HealthDeps(postgres="down", pgvector="down")
    finally:
        try:
            await conn.close(timeout=CHECK_TIMEOUT_SECONDS)
        except Exception:
            conn.terminate()
    return HealthDeps(postgres="ok", pgvector="ok" if row is not None else "missing")


async def get_health_check(request: Request) -> HealthCheck:
    settings = request.app.state.settings

    async def run() -> HealthDeps:
        return await check_dependencies(settings.database_url)

    return run


router = APIRouter()


@router.get("/healthz", response_model=HealthResponse)
async def healthz(check: HealthCheck = Depends(get_health_check)) -> JSONResponse:
    try:
        deps = await check()
    except Exception:
        deps = HealthDeps(postgres="down", pgvector="down")
    healthy = deps.postgres == "ok" and deps.pgvector == "ok"
    body = HealthResponse(status="ok" if healthy else "degraded", deps=deps)
    return JSONResponse(
        status_code=200 if healthy else 503,
        content=body.model_dump(by_alias=True),
    )
