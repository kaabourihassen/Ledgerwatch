-- 001: pgvector extension, documents, chunks (ADR-008).
-- Dimension 384 assumes bge-small-en-v1.5 ([PENDING-PO]); change here and in
-- EMBEDDING_DIM only, before this migration is applied anywhere.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE documents (
    id uuid PRIMARY KEY,
    tenant_id text NOT NULL,
    source_ref text NOT NULL,
    title text,
    kind text CHECK (kind IN ('brand_guideline', 'campaign_note')),
    created_at timestamptz DEFAULT now(),
    UNIQUE (tenant_id, source_ref)
);

CREATE INDEX documents_tenant_id_idx ON documents (tenant_id);

CREATE TABLE chunks (
    id uuid PRIMARY KEY,
    document_id uuid REFERENCES documents (id) ON DELETE CASCADE,
    tenant_id text NOT NULL,
    idx int,
    content text,
    token_count int,
    embedding vector(384)
);

CREATE INDEX chunks_tenant_id_idx ON chunks (tenant_id);

CREATE INDEX chunks_embedding_hnsw_idx ON chunks USING hnsw (embedding vector_cosine_ops);
