import math
import subprocess
import sys

from analytics.retrieval import Embedder, FakeEmbedder


def test_deterministic_and_dimension():
    e = FakeEmbedder()
    assert e.dimension == 384
    a, b = e.embed(["hello world"]), e.embed(["hello world"])
    assert a == b
    assert len(a[0]) == 384


def test_different_texts_differ():
    v = FakeEmbedder().embed(["spend is up", "campaign paused"])
    assert v[0] != v[1]


def test_unit_norm_and_custom_dimension():
    e = FakeEmbedder(dimension=16)
    for vec in e.embed(["a", "a a", "", "some longer text here"]):
        assert len(vec) == 16
        assert math.isclose(math.sqrt(sum(x * x for x in vec)), 1.0, rel_tol=1e-9)


def test_stable_across_processes():
    code = (
        "from analytics.retrieval import FakeEmbedder;"
        "print(FakeEmbedder(32).embed(['hello world'])[0][:32])"
    )
    outs = {
        subprocess.run(
            [sys.executable, "-c", code], capture_output=True, text=True, check=True
        ).stdout
        for _ in range(2)
    }
    assert len(outs) == 1
    assert str(FakeEmbedder(32).embed(["hello world"])[0]) == outs.pop().strip()


def test_satisfies_protocol():
    e: Embedder = FakeEmbedder()
    assert e.dimension == 384
