/**
 * Parameterized PostgreSQL 18 SQL queries for pgvector HNSW retrieval,
 * unaccent Vietnamese FTS, and atomic RateLimitBucket upsert (BT04 / ADR17).
 */

export const SQL_RATE_LIMIT_UPSERT = `
INSERT INTO "RateLimitBucket" (id, "scopeKey", "windowStart", "windowSeconds", count, "expiresAt")
VALUES (gen_random_uuid(), $1, $2, $3, 1, $4)
ON CONFLICT ("scopeKey", "windowStart", "windowSeconds")
DO UPDATE SET count = "RateLimitBucket".count + 1
RETURNING count;
`.trim();

export const SQL_HYBRID_KNOWLEDGE_SEARCH = `
WITH filtered AS (
  SELECT kc.id, kc."sourceRevisionId", kc."locatorId", kc.text, kc.embedding
  FROM "KnowledgeChunk" kc
  LEFT JOIN "ChunkScope" cs ON cs."chunkId" = kc.id
  WHERE kc."generationId" = $1
    AND ($2::uuid IS NULL OR cs."artifactRevisionId" = $2::uuid OR cs."artifactRevisionId" IS NULL)
),
lexical AS (
  SELECT id, ROW_NUMBER() OVER (
    ORDER BY similarity(unaccent(lower(text)), unaccent(lower($3))) DESC
  ) AS lex_rank
  FROM filtered
  WHERE unaccent(lower(text)) % unaccent(lower($3))
     OR unaccent(lower(text)) ILIKE '%' || unaccent(lower($3)) || '%'
  LIMIT 20
),
semantic AS (
  SELECT id,
         1 - (embedding <=> $4::vector) AS cosine_score,
         ROW_NUMBER() OVER (ORDER BY embedding <=> $4::vector ASC) AS vec_rank
  FROM filtered
  ORDER BY embedding <=> $4::vector ASC
  LIMIT 20
)
SELECT f.id, f."sourceRevisionId", f."locatorId", f.text,
       COALESCE(s.cosine_score, 0) AS cosine_score,
       (COALESCE(1.0 / (60 + l.lex_rank), 0) + COALESCE(1.0 / (60 + s.vec_rank), 0)) AS rrf_score
FROM filtered f
LEFT JOIN lexical l ON l.id = f.id
LEFT JOIN semantic s ON s.id = f.id
WHERE l.id IS NOT NULL OR s.id IS NOT NULL
ORDER BY rrf_score DESC
LIMIT $5;
`.trim();
