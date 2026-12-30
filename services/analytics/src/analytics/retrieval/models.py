from dataclasses import dataclass


@dataclass(frozen=True)
class DocumentIn:
    source_ref: str
    title: str


@dataclass(frozen=True)
class EmbeddedChunk:
    idx: int
    text: str
    vector: list[float]
    token_count: int = 0


@dataclass(frozen=True)
class UpsertResult:
    document_id: str
    chunk_count: int


@dataclass(frozen=True)
class SearchHit:
    chunk_id: str
    document_id: str
    source_ref: str
    title: str
    text: str
    score: float


class VectorStoreUnavailable(Exception):
    """The vector store cannot be reached; the endpoint maps this to 503."""
