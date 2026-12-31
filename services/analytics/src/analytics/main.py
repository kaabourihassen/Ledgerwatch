from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from analytics.db import connection
from analytics.db.migrate import run_startup_migrations
from analytics.routes.zscore import router as zscore_router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    # No-op (never connects) unless VECTOR_STORE=pgvector; a MigrationError
    # propagates and stops startup.
    await run_in_threadpool(lambda: run_startup_migrations(connection.connect_from_env))
    yield


app = FastAPI(title="LedgerWatch Analytics", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    # FastAPI's default 422 shape minus `input` and `ctx` ({"detail": [{type, loc, msg}]}):
    # the offending input may be NaN/Infinity and is not JSON-serialisable.
    detail = [
        {"type": e["type"], "loc": list(e["loc"]), "msg": e["msg"]} for e in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": detail})


app.include_router(zscore_router)
