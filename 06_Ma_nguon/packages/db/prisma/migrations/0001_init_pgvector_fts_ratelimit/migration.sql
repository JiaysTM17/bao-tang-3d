-- ==============================================================================
-- Migration 0001: PostgreSQL 18 Physical Constraints, pgvector HNSW, FTS GIN,
-- and Atomic RateLimitBucket Upsert Helpers (BT04 / ADR17 / ADR20 / ADR24)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CameraPreset parent invariant: exactly one of roomRevisionId XOR assetVersionId
ALTER TABLE "CameraPreset"
  ADD CONSTRAINT camera_preset_parent_xor
  CHECK (("roomRevisionId" IS NOT NULL) <> ("assetVersionId" IS NOT NULL));

-- ArtifactRevision year span invariant
ALTER TABLE "ArtifactRevision"
  ADD CONSTRAINT artifact_revision_year_span
  CHECK ("startYear" IS NULL OR "endYear" IS NULL OR "startYear" <= "endYear");

-- pgvector HNSW index for KnowledgeChunk (baseline 1536 dimensions)
CREATE INDEX IF NOT EXISTS knowledge_chunk_embedding_hnsw_idx
  ON "KnowledgeChunk"
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Vietnamese unaccent FTS GIN index on Alias & ArtifactRevision
CREATE INDEX IF NOT EXISTS alias_normalized_trgm_idx
  ON "Alias"
  USING gin ("normalizedAlias" gin_trgm_ops);

-- Atomic RateLimitBucket upsert query template (executed via parameterized SQL):
-- INSERT INTO "RateLimitBucket" (id, "scopeKey", "windowStart", "windowSeconds", count, "expiresAt")
-- VALUES (gen_random_uuid(), $1, $2, $3, 1, $4)
-- ON CONFLICT ("scopeKey", "windowStart", "windowSeconds")
-- DO UPDATE SET count = "RateLimitBucket".count + 1
-- RETURNING count;
