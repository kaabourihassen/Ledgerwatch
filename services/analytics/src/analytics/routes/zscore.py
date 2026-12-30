from fastapi import APIRouter
from fastapi.exceptions import RequestValidationError

from analytics.schemas.zscore import ZScoreRequest, ZScoreResponse
from analytics.stats.zscore import NonFiniteResultError, compute

router = APIRouter()


@router.post("/zscore", response_model=ZScoreResponse, response_model_by_alias=True)
def post_zscore(body: ZScoreRequest) -> ZScoreResponse:
    try:
        r = compute(body.series_a, body.series_b)
    except NonFiniteResultError as exc:
        # Same 422 shape as schema validation; nothing from the input is echoed.
        raise RequestValidationError(
            [{"type": "value_error", "loc": ("body",), "msg": str(exc)}]
        ) from exc
    return ZScoreResponse(
        z_score=r.z_score,
        mean_a=r.mean_a,
        mean_b=r.mean_b,
        std_a=r.std_a,
        n_a=r.n_a,
        n_b=r.n_b,
        note=r.note,
    )
