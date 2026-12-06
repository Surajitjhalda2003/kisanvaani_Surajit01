-- Core KisanVaani schema. This file is intentionally additive and idempotent.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS escalations (
  id TEXT PRIMARY KEY,
  farmer_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  question TEXT NOT NULL,
  reason TEXT NOT NULL,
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

CREATE TABLE IF NOT EXISTS conversations (
  id BIGSERIAL PRIMARY KEY,
  principal_id TEXT NOT NULL,
  principal_role TEXT NOT NULL,
  language TEXT NOT NULL,
  input_mode TEXT NOT NULL,
  domain TEXT,
  outcome TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS escalations_farmer_created_idx
  ON escalations (farmer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS escalations_expert_status_idx
  ON escalations (expert_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_actor_created_idx
  ON audit_events (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS conversations_principal_created_idx
  ON conversations (principal_id, created_at DESC);
