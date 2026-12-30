from typing import Protocol


class Tokenizer(Protocol):
    def encode(self, text: str) -> list[int]: ...

    def decode(self, ids: list[int]) -> str: ...


class WhitespaceTokenizer:
    """Deterministic, offline tokenizer for EMBEDDER=fake: one token per whitespace word.

    Ids are assigned in first-seen order; decode joins words with a single space.
    """

    def __init__(self) -> None:
        self._ids: dict[str, int] = {}
        self._words: list[str] = []

    def encode(self, text: str) -> list[int]:
        out: list[int] = []
        for word in text.split():
            idx = self._ids.get(word)
            if idx is None:
                idx = len(self._words)
                self._ids[word] = idx
                self._words.append(word)
            out.append(idx)
        return out

    def decode(self, ids: list[int]) -> str:
        return " ".join(self._words[i] for i in ids)
