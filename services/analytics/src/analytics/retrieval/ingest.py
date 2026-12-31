from analytics.retrieval.chunker import chunk
from analytics.retrieval.embedder import Embedder
from analytics.retrieval.models import DocumentIn, EmbeddedChunk, UpsertResult
from analytics.retrieval.store import VectorStore
from analytics.retrieval.tokenizer import Tokenizer


class IngestionService:
    """chunk -> embed -> upsert. The tenant is always the explicit argument."""

    def __init__(self, tokenizer: Tokenizer, embedder: Embedder, store: VectorStore) -> None:
        self._tokenizer = tokenizer
        self._embedder = embedder
        self._store = store

    def ingest(self, tenant_id: str, document: DocumentIn, text: str) -> UpsertResult:
        chunks = chunk(text, self._tokenizer)
        vectors = self._embedder.embed([c.text for c in chunks]) if chunks else []
        embedded = [
            EmbeddedChunk(idx=c.idx, text=c.text, vector=v, token_count=c.token_count)
            for c, v in zip(chunks, vectors, strict=True)
        ]
        return self._store.upsert(tenant_id, document, embedded)
