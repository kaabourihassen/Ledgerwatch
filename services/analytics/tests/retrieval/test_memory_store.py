import pytest

from analytics.retrieval import (
    DocumentIn,
    EmbeddedChunk,
    FakeEmbedder,
    InMemoryVectorStore,
    VectorStore,
    VectorStoreUnavailable,
)

DIM = 16
EMB = FakeEmbedder(DIM)


def ec(idx: int, text: str) -> EmbeddedChunk:
    return EmbeddedChunk(idx=idx, text=text, vector=EMB.embed([text])[0], token_count=1)


def test_tenant_isolation_exact_vector():
    s: VectorStore = InMemoryVectorStore(DIM)
    s.upsert("B", DocumentIn("doc", "B doc"), [ec(0, "secret")])
    s.upsert("A", DocumentIn("doc", "A doc"), [ec(0, "other thing")])
    hits = s.search("A", EMB.embed(["secret"])[0], 10)
    assert len(hits) == 1
    assert hits[0].title == "A doc"
    assert s.search("C", EMB.embed(["secret"])[0], 10) == []


def test_reupsert_replaces_and_keeps_document_id():
    s = InMemoryVectorStore(DIM)
    r1 = s.upsert("A", DocumentIn("ref", "t"), [ec(0, "one"), ec(1, "two")])
    ids1 = {h.chunk_id for h in s.search("A", EMB.embed(["one"])[0], 10)}
    r2 = s.upsert("A", DocumentIn("ref", "t2"), [ec(0, "three")])
    hits = s.search("A", EMB.embed(["one"])[0], 10)
    assert r1.document_id == r2.document_id
    assert (r1.chunk_count, r2.chunk_count) == (2, 1)
    assert len(hits) == 1 and hits[0].text == "three" and hits[0].title == "t2"
    assert hits[0].document_id == r1.document_id
    assert hits[0].source_ref == "ref"
    assert hits[0].chunk_id not in ids1


def test_sorted_and_limited():
    s = InMemoryVectorStore(DIM)
    s.upsert("A", DocumentIn("r", "t"), [ec(i, f"text number {i} {'x' * i}") for i in range(6)])
    q = EMB.embed(["text number 3 xxx"])[0]
    hits = s.search("A", q, 3)
    assert len(hits) == 3
    assert [h.score for h in hits] == sorted((h.score for h in hits), reverse=True)
    assert hits[0].text == "text number 3 xxx"
    assert hits[0].score == pytest.approx(1.0)


def test_dimension_mismatch():
    s = InMemoryVectorStore(DIM)
    with pytest.raises(ValueError):
        s.upsert("A", DocumentIn("r", "t"), [EmbeddedChunk(0, "x", [1.0, 0.0])])
    with pytest.raises(ValueError):
        s.search("A", [1.0], 1)


def test_health_and_unavailable_type():
    assert InMemoryVectorStore(DIM).health() is True
    assert issubclass(VectorStoreUnavailable, Exception)
