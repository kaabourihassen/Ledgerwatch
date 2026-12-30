import pytest
from fastapi.testclient import TestClient

from analytics.main import app

client = TestClient(app)
HEADERS = {"Content-Type": "application/json"}


def test_ok() -> None:
    res = client.post("/zscore", json={"seriesA": [10, 12, 14, 16, 18], "seriesB": [20, 22, 24]})
    assert res.status_code == 200
    body = res.json()
    assert set(body) == {"zScore", "meanA", "meanB", "stdA", "nA", "nB", "note"}
    assert body["zScore"] == pytest.approx(2.52982213, rel=1e-9)
    assert body["meanA"] == 14
    assert body["meanB"] == 22
    assert body["stdA"] == pytest.approx(3.16227766, rel=1e-8)
    assert (body["nA"], body["nB"], body["note"]) == (5, 3, None)


def test_metric_accepted_and_ignored() -> None:
    base = {"seriesA": [1, 2, 3], "seriesB": [4]}
    a = client.post("/zscore", json=base)
    b = client.post("/zscore", json={**base, "metric": "spend"})
    assert b.status_code == 200
    assert a.json() == b.json()
    assert "metric" not in b.json()


def test_zero_variance() -> None:
    res = client.post("/zscore", json={"seriesA": [5, 5, 5], "seriesB": [7]})
    assert res.status_code == 200
    assert res.json() == {
        "zScore": None, "meanA": 5, "meanB": 7, "stdA": 0, "nA": 3, "nB": 1,
        "note": "zero_variance",
    }


@pytest.mark.parametrize(
    "payload",
    [
        {"seriesA": [], "seriesB": [1]},
        {"seriesA": [1], "seriesB": [1]},
        {"seriesA": [1, 2], "seriesB": []},
        {"seriesB": [1]},
        {"seriesA": [1, 2]},
        {"seriesA": [1, 2], "seriesB": None},
        {"seriesA": [1, "2"], "seriesB": [1]},
        {"seriesA": [1, True], "seriesB": [1]},
        {"seriesA": [1, None], "seriesB": [1]},
        {"seriesA": [1, 2], "seriesB": ["3"]},
    ],
)
def test_invalid_422(payload: dict) -> None:
    assert client.post("/zscore", json=payload).status_code == 422


@pytest.mark.parametrize(
    "raw",
    [
        '{"seriesA": [1, NaN], "seriesB": [1]}',
        '{"seriesA": [1, 2], "seriesB": [Infinity]}',
        '{"seriesA": [1, -Infinity], "seriesB": [1]}',
        "not json",
    ],
)
def test_raw_invalid_422(raw: str) -> None:
    assert client.post("/zscore", content=raw, headers=HEADERS).status_code == 422
