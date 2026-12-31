import re
from pathlib import Path

from analytics.retrieval import EMBEDDING_DIM

SQL = (Path(__file__).resolve().parents[2] / "migrations" / "001_retrieval.sql").read_text()


def table(name: str) -> str:
    m = re.search(rf"CREATE TABLE {name} \((.*?)\n\);", SQL, re.S)
    assert m, name
    return m.group(1)


def test_extension():
    assert "CREATE EXTENSION IF NOT EXISTS vector" in SQL


def test_documents():
    t = table("documents")
    assert "UNIQUE (tenant_id, source_ref)" in t
    assert re.search(r"tenant_id text NOT NULL", t)
    assert "'brand_guideline'" in t and "'campaign_note'" in t
    assert "ON documents (tenant_id)" in SQL


def test_chunks():
    t = table("chunks")
    assert re.search(r"tenant_id text NOT NULL", t)
    assert "ON DELETE CASCADE" in t
    assert "ON chunks (tenant_id)" in SQL
    assert re.search(r"USING hnsw \(embedding vector_cosine_ops\)", SQL)


def test_dimension_matches_embedding_dim():
    assert f"embedding vector({EMBEDDING_DIM})" in table("chunks")
    assert EMBEDDING_DIM == 384


def test_chunk_tenant_tied_to_document_tenant():
    assert "UNIQUE (id, tenant_id)" in table("documents")
    # NOT NULL, otherwise MATCH SIMPLE lets a NULL document_id skip the FK
    assert "document_id uuid NOT NULL" in table("chunks")
    assert re.search(
        r"FOREIGN KEY \(document_id, tenant_id\) REFERENCES documents \(id, tenant_id\)"
        r" ON DELETE CASCADE",
        table("chunks"),
    )
