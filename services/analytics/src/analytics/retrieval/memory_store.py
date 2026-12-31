import math
import threading
import uuid
from dataclasses import dataclass

from analytics.retrieval.embedder import EMBEDDING_DIM
from analytics.retrieval.models import (
    DocumentIn,
    EmbeddedChunk,
    SearchHit,
    UpsertResult,
)


@dataclass
class _Doc:
    document_id: str
    source_ref: str
    title: str


@dataclass
class _Chunk:
    chunk_id: str
    tenant_id: str
    document_id: str
    text: str
    vector: list[float]


def _cosine(a: list[float], b: list[float]) -> float:
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return sum(x * y for x, y in zip(a, b, strict=True)) / (na * nb)


class InMemoryVectorStore:
    """Thread-safe: a single lock guards upsert and search (sync routes run in a threadpool)."""

    def __init__(self, dimension: int = EMBEDDING_DIM) -> None:
        if dimension <= 0:
            raise ValueError("dimension must be > 0")
        self._dimension = dimension
        self._lock = threading.Lock()
        self._docs: dict[tuple[str, str], _Doc] = {}
        self._chunks: dict[str, _Chunk] = {}

    @property
    def dimension(self) -> int:
        return self._dimension

    def upsert(
        self, tenant_id: str, document: DocumentIn, chunks: list[EmbeddedChunk]
    ) -> UpsertResult:
        for c in chunks:
            if len(c.vector) != self._dimension:
                raise ValueError(
                    f"vector dimension {len(c.vector)} != store dimension {self._dimension}"
                )
        with self._lock:
            key = (tenant_id, document.source_ref)
            doc = self._docs.get(key)
            if doc is None:
                doc = _Doc(str(uuid.uuid4()), document.source_ref, document.title)
                self._docs[key] = doc
            else:
                doc.title = document.title
                stale = [
                    cid
                    for cid, ch in self._chunks.items()
                    if ch.tenant_id == tenant_id and ch.document_id == doc.document_id
                ]
                for cid in stale:
                    del self._chunks[cid]
            for c in sorted(chunks, key=lambda c: c.idx):
                cid = str(uuid.uuid4())
                self._chunks[cid] = _Chunk(cid, tenant_id, doc.document_id, c.text, list(c.vector))
            return UpsertResult(document_id=doc.document_id, chunk_count=len(chunks))

    def search(self, tenant_id: str, vector: list[float], k: int) -> list[SearchHit]:
        if len(vector) != self._dimension:
            raise ValueError(
                f"vector dimension {len(vector)} != store dimension {self._dimension}"
            )
        if k <= 0:
            return []
        with self._lock:
            docs = {d.document_id: d for (t, _), d in self._docs.items() if t == tenant_id}
            scored: list[SearchHit] = []
            for ch in self._chunks.values():
                if ch.tenant_id != tenant_id:
                    continue
                doc = docs[ch.document_id]
                scored.append(
                    SearchHit(
                        chunk_id=ch.chunk_id,
                        document_id=ch.document_id,
                        source_ref=doc.source_ref,
                        title=doc.title,
                        text=ch.text,
                        score=_cosine(vector, ch.vector),
                    )
                )
        scored.sort(key=lambda h: h.score, reverse=True)
        return scored[:k]

    def health(self) -> bool:
        return True
