import math

import pytest

from analytics.retrieval import Chunk, chunk


class WhitespaceTokenizer:
    """Deterministic: each whitespace word 'wN' is token id N."""

    def encode(self, text: str) -> list[int]:
        return [int(w[1:]) for w in text.split()]

    def decode(self, ids: list[int]) -> str:
        return " ".join(f"w{i}" for i in ids)


def make_text(n: int) -> str:
    return " ".join(f"w{i}" for i in range(n))


TOK = WhitespaceTokenizer()


def expected_count(n: int) -> int:
    if n == 0:
        return 0
    if n <= 500:
        return 1
    return math.ceil((n - 500) / 450) + 1


@pytest.mark.parametrize("n", [0, 1, 299, 300, 500, 501, 950, 951, 1400, 5000])
def test_invariants(n: int) -> None:
    chunks = chunk(make_text(n), TOK)
    assert len(chunks) == expected_count(n)
    covered: set[int] = set()
    for i, c in enumerate(chunks):
        assert c.idx == i
        assert c.token_count == c.end_token - c.start_token
        assert c.token_count <= 500
        assert c.start_token < n
        if i < len(chunks) - 1:
            assert 300 <= c.token_count <= 500
            nxt = chunks[i + 1]
            assert nxt.start_token == c.end_token - 50
            assert TOK.encode(c.text)[-50:] == TOK.encode(nxt.text)[:50]
        covered.update(range(c.start_token, c.end_token))
        assert TOK.encode(c.text) == list(range(c.start_token, c.end_token))
    assert covered == set(range(n))


def test_boundaries() -> None:
    assert len(chunk(make_text(500), TOK)) == 1
    two = chunk(make_text(501), TOK)
    assert len(two) == 2
    assert two[1].token_count == 51


@pytest.mark.parametrize("text", ["", "   \n\t "])
def test_empty(text: str) -> None:
    assert chunk(text, TOK) == []


@pytest.mark.parametrize(
    "kwargs",
    [
        {"min": 600},
        {"overlap": 300},
        {"overlap": 400},
        {"min": 0},
        {"max": 0},
        {"overlap": 0},
        {"min": -1},
        {"overlap": -5},
    ],
)
def test_invalid_params(kwargs: dict[str, int]) -> None:
    with pytest.raises(ValueError):
        chunk(make_text(10), TOK, **kwargs)


def test_deterministic() -> None:
    text = make_text(1400)
    a = chunk(text, TOK)
    assert a == chunk(text, TOK)
    assert all(isinstance(c, Chunk) for c in a)
