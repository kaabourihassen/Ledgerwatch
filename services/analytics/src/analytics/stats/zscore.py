"""Pure z-score statistic (no I/O). Definition is [PENDING-PO]."""

import statistics
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class ZScoreResult:
    z_score: float | None
    mean_a: float
    mean_b: float
    std_a: float
    n_a: int
    n_b: int
    note: Literal["zero_variance"] | None


def compute(series_a: Sequence[float], series_b: Sequence[float]) -> ZScoreResult:
    """z = (mean(B) - mean(A)) / sampleStd(A), sample std with n-1.

    Requires len(series_a) >= 2 and len(series_b) >= 1 (ValueError otherwise).
    """
    if len(series_a) < 2:
        raise ValueError("series_a needs at least 2 elements")
    if len(series_b) < 1:
        raise ValueError("series_b needs at least 1 element")
    mean_a = statistics.fmean(series_a)
    mean_b = statistics.fmean(series_b)
    std_a = statistics.stdev(series_a)
    if std_a == 0:
        return ZScoreResult(None, mean_a, mean_b, 0.0, len(series_a), len(series_b), "zero_variance")
    return ZScoreResult(
        (mean_b - mean_a) / std_a, mean_a, mean_b, std_a, len(series_a), len(series_b), None
    )
