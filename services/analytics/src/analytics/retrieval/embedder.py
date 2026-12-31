import hashlib
import math
import re
from typing import Protocol

# Must match vector(N) in migrations/001_retrieval.sql (checked by a test).
EMBEDDING_DIM = 384

_TOKEN_RE = re.compile(r"\w+")


class Embedder(Protocol):
    @property
    def dimension(self) -> int: ...

    def embed(self, texts: list[str]) -> list[list[float]]: ...


class FakeEmbedder:
    """Deterministic hashing embedder: no randomness, no network."""

    def __init__(self, dimension: int = EMBEDDING_DIM) -> None:
        if dimension <= 0:
            raise ValueError("dimension must be > 0")
        self._dimension = dimension

    @property
    def dimension(self) -> int:
        return self._dimension

    def embed(self, texts: list[str]) -> list[list[float]]:
        return [self._embed_one(t) for t in texts]

    def _embed_one(self, text: str) -> list[float]:
        vec = [0.0] * self._dimension
        tokens = _TOKEN_RE.findall(text.lower()) or [text]
        for tok in tokens:
            digest = hashlib.sha256(tok.encode("utf-8")).digest()
            bucket = int.from_bytes(digest[:8], "big") % self._dimension
            sign = 1.0 if digest[8] & 1 else -1.0
            vec[bucket] += sign
        norm = math.sqrt(sum(v * v for v in vec))
        if norm == 0.0:
            # tokens cancelled out: fall back to a single hashed bucket
            digest = hashlib.sha256(text.encode("utf-8")).digest()
            vec = [0.0] * self._dimension
            vec[int.from_bytes(digest[:8], "big") % self._dimension] = 1.0
            return vec
        return [v / norm for v in vec]
