from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from analytics.config import load_settings
from analytics.db import connection
from analytics.db.migrate import run_startup_migrations
from analytics.deps import build_container
from analytics.retrieval.models import VectorStoreUnavailable
from analytics.routes.documents import router as documents_router
from analytics.routes.zscore import router as zscore_router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Fail fast: ConfigError here aborts startup with a message naming the variable.
    app.state.container = build_container(load_settings())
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


@app.exception_handler(VectorStoreUnavailable)
async def vector_store_unavailable_handler(
    request: Request, exc: VectorStoreUnavailable
) -> JSONResponse:
    # Fixed body: never echo the exception text (may contain a connection string).
    return JSONResponse(
        status_code=503,
        content={
            "error": {
                "code": "vector_store_unavailable",
                "message": "The vector store is unavailable.",
            }
        },
    )


app.include_router(zscore_router)
app.include_router(documents_router)
