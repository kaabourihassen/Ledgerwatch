from typing import Protocol

from analytics.retrieval.models import (
    DocumentIn,
    EmbeddedChunk,
    SearchHit,
    UpsertResult,
)


class VectorStore(Protocol):
    def upsert(
        self, tenant_id: str, document: DocumentIn, chunks: list[EmbeddedChunk]
    ) -> UpsertResult: ...

    def search(self, tenant_id: str, vector: list[float], k: int) -> list[SearchHit]: ...

    def health(self) -> bool: ...
