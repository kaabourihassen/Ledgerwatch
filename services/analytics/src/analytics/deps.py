from collections.abc import Callable
from dataclasses import dataclass

from fastapi import Depends, Request

from analytics.config import ConfigError, Settings
from analytics.retrieval.embedder import Embedder, FakeEmbedder
from analytics.retrieval.ingest import IngestionService
from analytics.retrieval.memory_store import InMemoryVectorStore
from analytics.retrieval.store import VectorStore
from analytics.retrieval.tokenizer import Tokenizer, WhitespaceTokenizer


@dataclass(frozen=True)
class Container:
    # A factory, not an instance: the fake tokenizer is stateful, so each request gets its own.
    tokenizer_factory: Callable[[], Tokenizer]
    embedder: Embedder
    store: VectorStore


def build_container(settings: Settings) -> Container:
    """Select implementations from config. Never falls back silently."""
    if settings.embedder == "fake":
        embedder: Embedder = FakeEmbedder()
        tokenizer_factory: Callable[[], Tokenizer] = WhitespaceTokenizer
    else:
        raise ConfigError("EMBEDDER is not available yet for the selected value")
    if settings.vector_store == "memory":
        store: VectorStore = InMemoryVectorStore(dimension=embedder.dimension)
    else:
        raise ConfigError("VECTOR_STORE is not available yet for the selected value")
    return Container(tokenizer_factory=tokenizer_factory, embedder=embedder, store=store)


def _container(request: Request) -> Container:
    container: Container = request.app.state.container
    return container


def get_tokenizer(container: Container = Depends(_container)) -> Tokenizer:
    return container.tokenizer_factory()


def get_embedder(container: Container = Depends(_container)) -> Embedder:
    return container.embedder


def get_vector_store(container: Container = Depends(_container)) -> VectorStore:
    return container.store


def get_ingestion_service(
    tokenizer: Tokenizer = Depends(get_tokenizer),
    embedder: Embedder = Depends(get_embedder),
    store: VectorStore = Depends(get_vector_store),
) -> IngestionService:
    return IngestionService(tokenizer, embedder, store)
