from fastapi import APIRouter

from analytics.schemas.zscore import ZScoreRequest, ZScoreResponse
from analytics.stats.zscore import compute

router = APIRouter()


@router.post("/zscore", response_model=ZScoreResponse, response_model_by_alias=True)
def post_zscore(body: ZScoreRequest) -> ZScoreResponse:
    r = compute(body.series_a, body.series_b)
    return ZScoreResponse(
        z_score=r.z_score,
        mean_a=r.mean_a,
        mean_b=r.mean_b,
        std_a=r.std_a,
        n_a=r.n_a,
        n_b=r.n_b,
        note=r.note,
    )
