from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from analytics.health import router as health_router
from analytics.settings import load_settings


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Fails startup (non-zero exit under uvicorn) naming DATABASE_URL if unset.
    app.state.settings = load_settings()
    yield


app = FastAPI(title="LedgerWatch Analytics", lifespan=lifespan)
app.include_router(health_router)
