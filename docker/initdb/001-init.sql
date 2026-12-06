CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS escalations (
  id TEXT PRIMARY KEY,
  farmer_id TEXT NOT NULL CHECK (length(trim(farmer_id)) > 0),
  domain TEXT NOT NULL CHECK (domain IN ('crop_health', 'weather', 'finance', 'schemes', 'supply_chain', 'market')),
  question TEXT NOT NULL CHECK (length(trim(question)) > 0),
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  expert_id TEXT,
  expert_name TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reply TEXT,
  answered_at TIMESTAMPTZ,
  CHECK (
    (status = 'open' AND reply IS NULL AND answered_at IS NULL) OR
    (status = 'answered' AND reply IS NOT NULL AND answered_at IS NOT NULL AND length(trim(reply)) > 0)
  )
);

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGSERIAL PRIMARY KEY,
  actor_id TEXT NOT NULL CHECK (length(trim(actor_id)) > 0),
  role TEXT NOT NULL CHECK (role IN ('farmer', 'field_officer', 'expert', 'admin')),
  domain TEXT CHECK (domain IS NULL OR domain IN ('market', 'supply_chain', 'finance', 'schemes', 'crop_health', 'weather', 'none')),
  outcome TEXT CHECK (outcome IS NULL OR outcome IN ('answered', 'caveat', 'refused', 'blocked', 'escalated', 'declined', 'retake')),
  escalated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS knowledge_vectors (
  id BIGSERIAL PRIMARY KEY,
  document_id TEXT NOT NULL CHECK (length(trim(document_id)) > 0),
  source TEXT NOT NULL CHECK (length(trim(source)) > 0),
  document_version TEXT,
  language TEXT,
  page_number INTEGER CHECK (page_number IS NULL OR page_number > 0),
  superseded BOOLEAN NOT NULL DEFAULT FALSE,
  ocr_validated BOOLEAN NOT NULL DEFAULT FALSE,
  text TEXT NOT NULL CHECK (length(trim(text)) > 0),
  embedding vector(384)
);

CREATE INDEX IF NOT EXISTS knowledge_vectors_embedding_idx
  ON knowledge_vectors USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS knowledge_vectors_document_idx
  ON knowledge_vectors (document_id, document_version);
CREATE INDEX IF NOT EXISTS knowledge_vectors_source_page_idx
  ON knowledge_vectors (source, page_number);
CREATE INDEX IF NOT EXISTS escalations_farmer_created_idx
  ON escalations (farmer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS escalations_expert_status_idx
  ON escalations (expert_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS escalations_domain_status_idx
  ON escalations (domain, status, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_actor_created_idx
  ON audit_events (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_domain_created_idx
  ON audit_events (domain, created_at DESC)
  WHERE domain IS NOT NULL;

CREATE TABLE IF NOT EXISTS conversations (
  id BIGSERIAL PRIMARY KEY,
  principal_id TEXT NOT NULL,
  principal_role TEXT NOT NULL CHECK (principal_role IN ('farmer', 'field_officer', 'expert', 'admin')),
  language TEXT NOT NULL CHECK (language IN ('en', 'hi', 'mr', 'te', 'ta')),
  input_mode TEXT NOT NULL CHECK (input_mode IN ('text', 'voice', 'photo')),
  domain TEXT,
  outcome TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS conversations_principal_created_idx
  ON conversations (principal_id, created_at DESC);
