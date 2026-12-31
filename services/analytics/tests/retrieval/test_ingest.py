from analytics.retrieval import DocumentIn, FakeEmbedder, InMemoryVectorStore, chunk
from analytics.retrieval.ingest import IngestionService
from analytics.retrieval.tokenizer import WhitespaceTokenizer


def test_ingest_chunks_embeds_upserts() -> None:
    tok = WhitespaceTokenizer()
    store = InMemoryVectorStore()
    svc = IngestionService(tok, FakeEmbedder(), store)
    text = " ".join(f"w{i}" for i in range(1200))
    r = svc.ingest("t1", DocumentIn("ref", "T"), text)
    assert r.chunk_count == len(chunk(text, tok))
    hits = store.search("t1", FakeEmbedder().embed(["w5"])[0], 3)
    assert hits
    assert store.search("t2", FakeEmbedder().embed(["w5"])[0], 3) == []


def test_whitespace_tokenizer_roundtrip() -> None:
    tok = WhitespaceTokenizer()
    ids = tok.encode("a b  a\nc")
    assert ids == [0, 1, 0, 2]
    assert tok.decode(ids) == "a b a c"
