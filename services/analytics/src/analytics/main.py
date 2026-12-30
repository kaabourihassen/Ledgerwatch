from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from analytics.routes.zscore import router as zscore_router

app = FastAPI(title="LedgerWatch Analytics")


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    # FastAPI's default 422 shape minus `input` and `ctx` ({"detail": [{type, loc, msg}]}):
    # the offending input may be NaN/Infinity and is not JSON-serialisable.
    detail = [
        {"type": e["type"], "loc": list(e["loc"]), "msg": e["msg"]} for e in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": detail})


app.include_router(zscore_router)
