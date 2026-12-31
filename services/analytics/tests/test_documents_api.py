import socket
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from analytics.deps import get_embedder, get_tokenizer, get_vector_store
from analytics.main import app
from analytics.retrieval import (
    DocumentIn,
    EmbeddedChunk,
    FakeEmbedder,
    InMemoryVectorStore,
    UpsertResult,
    VectorStoreUnavailable,
    chunk,
)
from analytics.retrieval.tokenizer import WhitespaceTokenizer


@pytest.fixture(autouse=True)
def no_network(monkeypatch: pytest.MonkeyPatch) -> None:
    def _fail(*args: object, **kwargs: object) -> None:
        raise AssertionError("network access attempted")

    monkeypatch.setattr(socket.socket, "connect", _fail)


@pytest.fixture
def store() -> InMemoryVectorStore:
    return InMemoryVectorStore()


@pytest.fixture
def client(store: InMemoryVectorStore) -> Iterator[TestClient]:
    app.dependency_overrides[get_tokenizer] = lambda: WhitespaceTokenizer()
    app.dependency_overrides[get_embedder] = lambda: FakeEmbedder()
    app.dependency_overrides[get_vector_store] = lambda: store
    yield TestClient(app)
    app.dependency_overrides.clear()


def payload(**over: object) -> dict[str, object]:
    base: dict[str, object] = {
        "tenantId": "t1",
        "sourceRef": "doc-1",
        "title": "Guide",
        "kind": "brand_guideline",
        "text": " ".join(f"w{i}" for i in range(1000)),
    }
    base.update(over)
    return base


def chunks_of(store: InMemoryVectorStore, tenant: str) -> list[object]:
    return [c for c in store._chunks.values() if c.tenant_id == tenant]


def test_happy_path(client: TestClient, store: InMemoryVectorStore) -> None:
    p = payload()
    res = client.post("/documents", json=p)
    assert res.status_code == 201
    body = res.json()
    assert set(body) == {"documentId", "chunkCount"}
    expected = len(chunk(str(p["text"]), WhitespaceTokenizer()))
    assert expected > 1
    assert body["chunkCount"] == expected
    assert len(chunks_of(store, "t1")) == expected


def test_idempotent(client: TestClient, store: InMemoryVectorStore) -> None:
    a = client.post("/documents", json=payload()).json()
    b = client.post("/documents", json=payload(text="w1 w2 w3")).json()
    assert a["documentId"] == b["documentId"]
    assert b["chunkCount"] == 1
    assert len(chunks_of(store, "t1")) == 1


def test_tenant_comes_from_body(client: TestClient, store: InMemoryVectorStore) -> None:
    client.post("/documents", json=payload(text="tenantId t2 hello"))
    assert len(chunks_of(store, "t1")) == 1
    assert chunks_of(store, "t2") == []


@pytest.mark.parametrize(
    "over",
    [
        {"tenantId": None},
        {"tenantId": ""},
        {"sourceRef": ""},
        {"tenantId": "   "},
        {"sourceRef": " \t"},
        {"kind": "other"},
        {"text": ""},
        {"text": "  \n\t "},
        {"tenantId": "t" * 257},
        {"sourceRef": "s" * 257},
        {"title": "x" * 513},
        {"text": "a" * 1_000_001},
    ],
)
def test_422(client: TestClient, over: dict[str, object]) -> None:
    p = payload(**over)
    if over.get("tenantId", 0) is None:
        del p["tenantId"]
    res = client.post("/documents", json=p)
    assert res.status_code == 422
    assert set(res.json()) == {"detail"}


def test_concurrent_ingest_same_source_ref(client: TestClient, store: InMemoryVectorStore) -> None:
    from concurrent.futures import ThreadPoolExecutor

    with ThreadPoolExecutor(max_workers=8) as ex:
        results = list(
            ex.map(lambda _: client.post("/documents", json=payload(text="a b c")).json(), range(16))
        )
    assert len({r["documentId"] for r in results}) == 1
    assert len(chunks_of(store, "t1")) == 1
    assert [c.text for c in chunks_of(store, "t1")] == ["a b c"]  # type: ignore[attr-defined]


def test_snake_case_rejected(client: TestClient) -> None:
    p = payload()
    p["tenant_id"] = p.pop("tenantId")
    assert client.post("/documents", json=p).status_code == 422


class _DownStore:
    def upsert(
        self, tenant_id: str, document: DocumentIn, chunks: list[EmbeddedChunk]
    ) -> UpsertResult:
        raise VectorStoreUnavailable("postgresql://user:secret@db:5432/x")

    def search(self, tenant_id: str, vector: list[float], k: int) -> list[object]:
        return []

    def health(self) -> bool:
        return False


def test_503(client: TestClient) -> None:
    app.dependency_overrides[get_vector_store] = lambda: _DownStore()
    res = client.post("/documents", json=payload())
    assert res.status_code == 503
    assert res.json()["error"]["code"] == "vector_store_unavailable"
    assert "secret" not in res.text and "postgresql" not in res.text


def test_no_search_endpoint(client: TestClient) -> None:
    assert client.post("/search", json={}).status_code == 404
