import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MuseumStore,
  SQL_HYBRID_KNOWLEDGE_SEARCH,
  SQL_RATE_LIMIT_UPSERT,
  appendDeletionJournal,
  createSeedMuseumData,
  normalizeVietnamese,
  readRecentTombstones,
} from "../src/index.js";

describe("@bt3d/db", () => {
  it("seeds 1 exhibition, 3 zones, 12 artifacts (6 3D + 6 2D), 1 6-stop tour, and 5 staff roles", () => {
    const data = createSeedMuseumData();
    expect(data.exhibitions).toHaveLength(1);
    expect(data.rooms).toHaveLength(3);
    expect(data.artifacts).toHaveLength(12);
    expect(data.tours[0]?.steps).toHaveLength(6);
    expect(data.staffUsers).toHaveLength(5);
    expect(data.knowledgeChunks.length).toBeGreaterThanOrEqual(24);
    expect(data.assetVersions.filter((a) => a.kind === "MODEL_3D")).toHaveLength(6);
  });

  it("performs Vietnamese unaccent FTS + Hybrid RRF k=60 retrieval", () => {
    const store = new MuseumStore();
    const hits = store.searchPublishedArtifacts({
      releaseId: store.state.releases[0]!.id,
      q: "trong dong",
    });
    expect(hits.some((h) => h.artifact.stableCode === "HV01")).toBe(true);
    expect(normalizeVietnamese("Đàn bầu Độc huyền cầm")).toBe("dan bau doc huyen cam");

    const ragHits = store.retrieveKnowledgeHybrid({
      generationId: store.state.releases[0]!.knowledgeGenerationId!,
      query: "Trống đồng được đúc bằng vật liệu gì?",
      artifactRevisionId: store.state.artifactRevisions[0]!.id,
      topK: 3,
    });
    expect(ragHits.length).toBeGreaterThan(0);
    expect(ragHits[0]!.chunk.id).toContain("HV01");
  });

  it("enforces RateLimitBucket 10/10m limit and persists DeletionJournal NDJSON tombstones", async () => {
    const store = new MuseumStore();
    const now = new Date("2026-12-09T08:00:00Z");
    for (let i = 1; i <= 10; i++) {
      const res = await store.incrementRateLimit("vis_01", 600, 10, now);
      expect(res.allowed).toBe(true);
      expect(res.count).toBe(i);
    }
    const blocked = await store.incrementRateLimit("vis_01", 600, 10, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const tmp = await mkdtemp(path.join(os.tmpdir(), "bt3d-dj-"));
    try {
      const entry = await appendDeletionJournal({
        journalDir: tmp,
        batchId: "batch_test_1",
        tombstone: {
          subjectTokenHash: "a".repeat(64),
          visitorSessionId: "vis_01",
          deletedAt: now.toISOString(),
          batchId: "batch_test_1",
        },
        now,
      });
      expect(entry.journalKey).toMatch(/^deletion-journal\/\d{4}-\d{2}-\d{2}\/batch_test_1\.ndjson$/);
      const replayed = await readRecentTombstones(tmp, new Date("2026-12-01T00:00:00Z"));
      expect(replayed).toHaveLength(1);
      expect(replayed[0]?.visitorSessionId).toBe("vis_01");
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("exposes parameterized PostgreSQL 18 SQL templates without string interpolation", () => {
    expect(SQL_RATE_LIMIT_UPSERT).toContain('ON CONFLICT ("scopeKey", "windowStart", "windowSeconds")');
    expect(SQL_HYBRID_KNOWLEDGE_SEARCH).toContain("1.0 / (60 +");
  });
});
