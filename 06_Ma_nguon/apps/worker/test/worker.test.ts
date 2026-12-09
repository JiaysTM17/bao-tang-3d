import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MuseumStore } from "@bt3d/db";
import {
  WORKER_LIMITS,
  checkAiQueueAdmission,
  processAiRequestJob,
  processAssetPosterJob,
  processPrivacyDeleteJob,
} from "../src/index.js";

describe("@bt3d/worker", () => {
  it("enforces pg-boss 2/1/10 concurrency caps and executes grounded AI job", async () => {
    expect(WORKER_LIMITS.GLOBAL_AI_CONCURRENCY).toBe(2);
    expect(WORKER_LIMITS.SESSION_AI_CONCURRENCY).toBe(1);
    expect(WORKER_LIMITS.QUEUE_AI_MAX).toBe(10);

    const store = new MuseumStore();
    const rel = store.state.releases[0]!;
    const hv01 = store.state.artifacts[0]!;

    await store.mutate((draft) => {
      draft.aiRequests.push({
        id: "air_job_01",
        visitorSessionId: "vis_01",
        idempotencyKey: "key-12345678",
        payloadHash: "h1",
        questionText: "Trống đồng được đúc bằng kỹ thuật nào?",
        context: {
          exhibitionSlug: "di-san-viet-nam",
          releaseId: rel.id,
          artifactId: hv01.id,
          locale: "vi",
          contextEpoch: 1,
        },
        acceptedEpoch: 1,
        state: "QUEUED",
        answerBlocks: [],
        citations: [],
        suggestedHotspotIds: [],
        refusalReason: null,
        nextActions: [],
        topCosineScore: null,
        events: [{ eventId: 1, state: "QUEUED", timestamp: new Date().toISOString() }],
        rowVersion: 1,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        createdAt: new Date().toISOString(),
      });
    });

    expect(checkAiQueueAdmission(store, "vis_01").allowed).toBe(false);
    expect(checkAiQueueAdmission(store, "vis_02").allowed).toBe(true);

    await processAiRequestJob(store, "air_job_01");
    const done = store.state.aiRequests.find((r) => r.id === "air_job_01")!;
    expect(done.state).toBe("COMPLETED");
    expect(done.citations.length).toBeGreaterThan(0);
  });

  it("executes asset.poster and privacy.delete with DeletionJournal tombstone", async () => {
    const store = new MuseumStore();
    const av01 = store.state.assetVersions[0]!;
    const posterRes = await processAssetPosterJob(store, av01.id, "HV01");
    expect(posterRes.valid).toBe(true);
    expect(posterRes.posterBytes).toBeGreaterThan(200);

    const tmp = await mkdtemp(path.join(os.tmpdir(), "bt3d-wkr-"));
    try {
      await store.mutate((draft) => {
        draft.visitorSessions.push({
          id: "vis_del_01",
          tokenHash: "b".repeat(64),
          csrfToken: "csrf_1234567890123456",
          noticeVersion: "v3.0",
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86400_000).toISOString(),
          deletedAt: null,
        });
      });

      await processPrivacyDeleteJob({
        store,
        visitorSessionId: "vis_del_01",
        tokenHash: "b".repeat(64),
        journalDir: tmp,
      });

      expect(store.state.visitorSessions[0]?.deletedAt).not.toBeNull();
      expect(store.state.deletionJournals).toHaveLength(1);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });
});
