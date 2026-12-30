import re
from pathlib import Path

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
    assert "vector(384)" in t
    assert "ON DELETE CASCADE" in t
    assert "ON chunks (tenant_id)" in SQL
    assert re.search(r"USING hnsw \(embedding vector_cosine_ops\)", SQL)
