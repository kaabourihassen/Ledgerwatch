import math

import pytest

from analytics.stats.zscore import NonFiniteResultError, compute


def approx(x: float) -> object:
    return pytest.approx(x, rel=1e-9)


def test_basic() -> None:
    r = compute([10, 12, 14, 16, 18], [20, 22, 24])
    assert r.mean_a == approx(14)
    assert r.mean_b == approx(22)
    assert r.std_a == approx(math.sqrt(10))
    assert r.z_score == approx(8 / math.sqrt(10))
    assert r.z_score == pytest.approx(2.52982213, abs=1e-8)
    assert (r.n_a, r.n_b, r.note) == (5, 3, None)


def test_second_fixture() -> None:
    r = compute([2, 4, 4, 4, 5, 5, 7, 9], [9, 9])
    assert r.mean_a == approx(5)
    assert r.std_a == approx(math.sqrt(32 / 7))
    assert r.std_a == pytest.approx(2.13808994, abs=1e-8)
    assert r.z_score == approx(4 / math.sqrt(32 / 7))
    assert r.z_score == pytest.approx(1.87082869, abs=1e-8)


def test_sign_preserved() -> None:
    assert compute([10, 12, 14, 16, 18], [8]).z_score == approx(-6 / math.sqrt(10))
    assert compute([10, 12, 14, 16, 18], [8]).z_score == pytest.approx(-1.89736660, abs=1e-8)


def test_zero_z() -> None:
    assert compute([3, 7], [5]).z_score == 0


def test_zero_variance() -> None:
    r = compute([5, 5, 5], [7])
    assert r.z_score is None
    assert r.std_a == 0
    assert r.note == "zero_variance"


def test_too_short_raises() -> None:
    with pytest.raises(ValueError):
        compute([1], [1])
    with pytest.raises(ValueError):
        compute([1, 2], [])


@pytest.mark.parametrize(
    "a, b",
    [([1e308, 1e308], [1.0]), ([0.0, 5e-324], [1.0]), ([1.0, 2.0], [1e308, 1e308])],
)
def test_extreme_values_raise_non_finite(a: list[float], b: list[float]) -> None:
    with pytest.raises(NonFiniteResultError):
        compute(a, b)
