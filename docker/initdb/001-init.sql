CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS escalations (
  id TEXT PRIMARY KEY,
  farmer_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  question TEXT,
  reason TEXT,
  expert_id TEXT,
  expert_name TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reply TEXT,
  answered_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGSERIAL PRIMARY KEY,
  actor_id TEXT NOT NULL,
  role TEXT NOT NULL,
  domain TEXT,
  outcome TEXT,
  escalated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS knowledge_vectors (
  id BIGSERIAL PRIMARY KEY,
  document_id TEXT NOT NULL,
  source TEXT NOT NULL,
  document_version TEXT,
  language TEXT,
  page_number INTEGER,
  superseded BOOLEAN NOT NULL DEFAULT FALSE,
  ocr_validated BOOLEAN NOT NULL DEFAULT FALSE,
  text TEXT NOT NULL,
  embedding vector(384)
);

CREATE INDEX IF NOT EXISTS knowledge_vectors_embedding_idx
  ON knowledge_vectors USING hnsw (embedding vector_cosine_ops);
