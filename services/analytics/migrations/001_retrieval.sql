-- 001: pgvector extension, documents, chunks (ADR-008).
-- Dimension 384 assumes bge-small-en-v1.5 ([PENDING-PO]); change here and in
-- EMBEDDING_DIM only, before this migration is applied anywhere.
-- Requires pgvector >= 0.5.0 (HNSW); the role must be allowed to CREATE
-- EXTENSION (or the extension must be pre-created).
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE documents (
    id uuid PRIMARY KEY,
    tenant_id text NOT NULL,
    source_ref text NOT NULL,
    title text,
    kind text CHECK (kind IN ('brand_guideline', 'campaign_note')),
    created_at timestamptz DEFAULT now(),
    UNIQUE (tenant_id, source_ref),
    UNIQUE (id, tenant_id)
);

CREATE INDEX documents_tenant_id_idx ON documents (tenant_id);

CREATE TABLE chunks (
    id uuid PRIMARY KEY,
    -- NOT NULL: with MATCH SIMPLE a NULL would skip the composite tenant FK
    document_id uuid NOT NULL,
    tenant_id text NOT NULL,
    idx int,
    content text,
    token_count int,
    embedding vector(384),
    -- a chunk's tenant must equal its parent document's tenant
    FOREIGN KEY (document_id, tenant_id) REFERENCES documents (id, tenant_id) ON DELETE CASCADE
);

CREATE INDEX chunks_tenant_id_idx ON chunks (tenant_id);

CREATE INDEX chunks_embedding_hnsw_idx ON chunks USING hnsw (embedding vector_cosine_ops);
