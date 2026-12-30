from dataclasses import dataclass

from analytics.retrieval.tokenizer import Tokenizer


@dataclass(frozen=True)
class Chunk:
    idx: int
    text: str
    token_count: int
    start_token: int
    end_token: int  # exclusive


def chunk(
    text: str,
    tokenizer: Tokenizer,
    min: int = 300,  # noqa: A002
    max: int = 500,  # noqa: A002
    overlap: int = 50,
) -> list[Chunk]:
    """Split text into overlapping token windows (window=max, step=max-overlap)."""
    if min <= 0 or max <= 0 or overlap <= 0:
        raise ValueError("min, max and overlap must be > 0")
    if min > max:
        raise ValueError("min must be <= max")
    if overlap >= min:
        raise ValueError("overlap must be < min")

    if not text.strip():
        return []
    ids = tokenizer.encode(text)
    total = len(ids)
    if total == 0:
        return []

    step = max - overlap
    chunks: list[Chunk] = []
    start = 0
    while True:
        end = start + max if start + max < total else total
        chunks.append(
            Chunk(
                idx=len(chunks),
                text=tokenizer.decode(ids[start:end]),
                token_count=end - start,
                start_token=start,
                end_token=end,
            )
        )
        if end >= total:
            break
        start += step
    return chunks
