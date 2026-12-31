import pytest
from fastapi.testclient import TestClient

from analytics.config import ConfigError, load_settings
from analytics.deps import build_container
from analytics.main import app


def test_valid() -> None:
    s = load_settings({"EMBEDDER": "fake", "VECTOR_STORE": "memory"})
    assert (s.embedder, s.vector_store) == ("fake", "memory")


@pytest.mark.parametrize(
    ("env", "name"),
    [
        ({"EMBEDDER": "bogus", "VECTOR_STORE": "memory"}, "EMBEDDER"),
        ({"EMBEDDER": "fake", "VECTOR_STORE": "bogus"}, "VECTOR_STORE"),
        ({"VECTOR_STORE": "memory"}, "EMBEDDER"),
        ({"EMBEDDER": "fake"}, "VECTOR_STORE"),
    ],
)
def test_invalid_names_variable(env: dict[str, str], name: str) -> None:
    with pytest.raises(ConfigError, match=name):
        load_settings(env)


@pytest.mark.parametrize(
    ("env", "name"),
    [
        ({"EMBEDDER": "fastembed", "VECTOR_STORE": "memory"}, "EMBEDDER"),
        ({"EMBEDDER": "fake", "VECTOR_STORE": "pgvector"}, "VECTOR_STORE"),
    ],
)
def test_unavailable_backends(env: dict[str, str], name: str) -> None:
    with pytest.raises(ConfigError, match=f"{name}.*not available"):
        build_container(load_settings(env))


def test_unknown_value_not_echoed() -> None:
    secret = "postgresql://user:pw@host/db"
    with pytest.raises(ConfigError) as exc:
        load_settings({"EMBEDDER": "fake", "VECTOR_STORE": secret})
    assert "VECTOR_STORE" in str(exc.value)
    assert "pw" not in str(exc.value)


def test_tokenizer_is_per_request() -> None:
    c = build_container(load_settings({"EMBEDDER": "fake", "VECTOR_STORE": "memory"}))
    a, b = c.tokenizer_factory(), c.tokenizer_factory()
    assert a is not b
    a.encode("foo bar")
    # A fresh tokenizer shares no vocabulary: its first word gets id 0.
    assert b.encode("baz") == [0]


def test_startup_fails_fast(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("EMBEDDER", "nope")
    monkeypatch.setenv("VECTOR_STORE", "memory")
    with pytest.raises(ConfigError, match="EMBEDDER"), TestClient(app):
        pass


def test_startup_ok(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("EMBEDDER", "fake")
    monkeypatch.setenv("VECTOR_STORE", "memory")
    with TestClient(app) as c:
        res = c.post(
            "/documents",
            json={
                "tenantId": "t",
                "sourceRef": "r",
                "title": "x",
                "kind": "campaign_note",
                "text": "hello world",
            },
        )
        assert res.status_code == 201
        assert res.json()["chunkCount"] == 1
