from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

# Strict: rejects numeric strings, booleans and null; NaN/Infinity rejected.
Number = Annotated[float, Field(strict=True, allow_inf_nan=False)]

_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class ZScoreRequest(BaseModel):
    model_config = _config

    series_a: Annotated[list[Number], Field(min_length=2)]
    series_b: Annotated[list[Number], Field(min_length=1)]
    metric: str | None = None  # accepted, unused, not returned


class ZScoreResponse(BaseModel):
    model_config = _config

    z_score: float | None
    mean_a: float
    mean_b: float
    std_a: float
    n_a: int
    n_b: int
    note: Literal["zero_variance"] | None
