import { randomUUID } from "node:crypto";
import path from "node:path";
import { executeGroundedRag } from "@bt3d/ai";
import { renderExhibitPosterSvg, validateGlbBuffer, generateExhibitGlb } from "@bt3d/asset-tools";
import {
  appendDeletionJournal,
  buildDeterministicEmbedding,
  normalizeVietnamese,
  saveLocalAssetBuffer,
  type MuseumStore,
} from "@bt3d/db";
import { canAdmitAiBudget, sha256Hex } from "@bt3d/domain";

export const WORKER_LIMITS = {
  GLOBAL_AI_CONCURRENCY: Number(process.env.WORKER_AI_CONCURRENCY ?? "2"),
  SESSION_AI_CONCURRENCY: Number(process.env.WORKER_AI_SESSION_CONCURRENCY ?? "1"),
  QUEUE_AI_MAX: Number(process.env.WORKER_AI_QUEUE_MAX ?? "10"),
  POLL_INTERVAL_MS: Number(process.env.SSE_POLL_INTERVAL_MS ?? "500"),
} as const;

export function checkAiQueueAdmission(
  store: MuseumStore,
  visitorSessionId: string,
): { allowed: boolean; reason?: string; retryAfterSeconds?: number } {
  const activeStates = new Set(["QUEUED", "RETRIEVING", "GENERATING", "VERIFYING"]);
  const activeAll = store.state.aiRequests.filter((r) => activeStates.has(r.state));
  if (activeAll.length >= WORKER_LIMITS.QUEUE_AI_MAX) {
    return { allowed: false, reason: "AI_QUEUE_FULL", retryAfterSeconds: 5 };
  }
  const activeSession = activeAll.filter((r) => r.visitorSessionId === visitorSessionId);
  if (activeSession.length >= WORKER_LIMITS.SESSION_AI_CONCURRENCY) {
    return { allowed: false, reason: "SESSION_AI_IN_FLIGHT", retryAfterSeconds: 2 };
  }
  return { allowed: true };
}

export async function processAiRequestJob(
  store: MuseumStore,
  requestId: string,
): Promise<void> {
  const req = store.state.aiRequests.find((r) => r.id === requestId);
  if (!req || req.state === "CANCELLED" || req.state === "COMPLETED" || req.state === "REFUSED") {
    return;
  }

  const period = store.state.budgetPeriods[0];
  if (period) {
    const budgetCheck = canAdmitAiBudget({
      capUsd: period.capUsd,
      actualUsd: period.actualUsd,
      reservedUsd: period.reservedUsd,
      estimatedRequestUsd: 0.005,
    });
    if (!budgetCheck.admitted) {
      await store.mutate((draft) => {
        const target = draft.aiRequests.find((r) => r.id === requestId);
        if (!target) return;
        target.state = "REFUSED";
        target.refusalReason = "Hạn mức ngân sách AI trong kỳ đã đạt ngưỡng trần.";
        target.events.push({
          eventId: target.events.length + 1,
          state: "REFUSED",
          timestamp: new Date().toISOString(),
        });
      });
      return;
    }
  }

  await store.mutate((draft) => {
    const target = draft.aiRequests.find((r) => r.id === requestId);
    if (!target || target.state === "CANCELLED") return;
    target.state = "RETRIEVING";
    target.events.push({
      eventId: target.events.length + 1,
      state: "RETRIEVING",
      timestamp: new Date().toISOString(),
    });
  });

  const result = await executeGroundedRag({
    store,
    requestId,
    question: req.questionText,
    context: req.context,
  });

  await store.mutate((draft) => {
    const target = draft.aiRequests.find((r) => r.id === requestId);
    if (!target || target.state === "CANCELLED") return;
    target.state = result.state;
    target.answerBlocks = result.answerBlocks;
    target.citations = result.citations;
    target.suggestedHotspotIds = result.suggestedHotspotIds;
    target.refusalReason = result.refusalReason;
    target.nextActions = result.nextActions;
    target.topCosineScore = result.topCosineScore;
    target.rowVersion += 1;
    target.events.push({
      eventId: target.events.length + 1,
      state: result.state,
      timestamp: new Date().toISOString(),
    });

    const p = draft.budgetPeriods[0];
    if (p && result.state === "COMPLETED") {
      const actualCost = 0.0012;
      p.actualUsd = Number((p.actualUsd + actualCost).toFixed(8));
      draft.budgetLedgers.push({
        id: randomUUID(),
        periodId: p.id,
        entryType: "DEBIT",
        amountUsd: actualCost,
        reason: `AIRequest ${requestId}`,
        createdAt: new Date().toISOString(),
      });
    }
  });
}

export async function processAssetPosterJob(
  store: MuseumStore,
  assetVersionId: string,
  stableCode: string,
): Promise<{ valid: boolean; posterBytes: number; errors: string[] }> {
  const glbBuf = generateExhibitGlb(stableCode);
  const validation = validateGlbBuffer(glbBuf, "LOW");
  const art = store.state.artifacts.find((a) => a.stableCode === stableCode);
  const rev = art ? store.state.artifactRevisions.find((r) => r.artifactId === art.id) : undefined;
  const svg = renderExhibitPosterSvg({
    stableCode,
    title: rev?.title ?? stableCode,
    periodLabel: rev?.periodLabel ?? "Bảo Tàng 3D",
    fidelityType: rev?.fidelityType ?? "ILLUSTRATION",
    zoneCode: art?.zoneCode ?? "K1",
  });
  const svgBuf = Buffer.from(svg, "utf8");
  const posterKey = `derived/${stableCode.toLowerCase()}-poster.svg`;
  if (validation.valid) {
    await saveLocalAssetBuffer(posterKey, svgBuf);
  }

  await store.mutate((draft) => {
    const av = draft.assetVersions.find((a) => a.id === assetVersionId);
    if (av) {
      av.metrics.triangleCount = validation.estimatedTriangles;
      const existingPoster = av.renditions.find((r) => r.level === "POSTER");
      if (existingPoster) {
        existingPoster.immutableKey = posterKey;
        existingPoster.hash = sha256Hex(svgBuf);
        existingPoster.bytes = svgBuf.length;
      } else {
        av.renditions.push({
          level: "POSTER",
          immutableKey: posterKey,
          hash: sha256Hex(svgBuf),
          bytes: svgBuf.length,
        });
      }
    }
    draft.jobs.push({
      id: randomUUID(),
      businessKey: `asset.poster:${assetVersionId}`,
      kind: "asset.poster",
      state: validation.valid ? "COMPLETED" : "FAILED",
      attempt: 1,
      errorCode: validation.valid ? null : validation.errors[0] ?? "ASSET_INVALID",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  return { valid: validation.valid, posterBytes: svgBuf.length, errors: validation.errors };
}

export async function processKnowledgeIndexJob(
  store: MuseumStore,
  generationId: string,
): Promise<number> {
  let indexedCount = 0;
  await store.mutate((draft) => {
    for (const chunk of draft.knowledgeChunks) {
      if (chunk.generationId === generationId) {
        chunk.normalizedText = normalizeVietnamese(chunk.text);
        chunk.embedding = buildDeterministicEmbedding(chunk.text);
        indexedCount += 1;
      }
    }
    draft.jobs.push({
      id: randomUUID(),
      businessKey: `knowledge.index:${generationId}:${Date.now()}`,
      kind: "knowledge.index",
      state: "COMPLETED",
      attempt: 1,
      errorCode: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });
  return indexedCount;
}

export async function processPrivacyDeleteJob(params: {
  store: MuseumStore;
  visitorSessionId: string;
  tokenHash: string;
  journalDir?: string;
}): Promise<void> {
  const { store, visitorSessionId, tokenHash } = params;
  const journalDir =
    params.journalDir ?? path.resolve(process.cwd(), ".local-data", "storage");
  const now = new Date();
  const batchId = randomUUID().slice(0, 8);
  const entry = await appendDeletionJournal({
    journalDir,
    batchId,
    tombstone: {
      subjectTokenHash: tokenHash,
      visitorSessionId,
      deletedAt: now.toISOString(),
      batchId,
    },
    now,
  });

  await store.mutate((draft) => {
    const sess = draft.visitorSessions.find((s) => s.id === visitorSessionId);
    if (sess) {
      sess.deletedAt = now.toISOString();
    }
    // Cancel pending AI requests and redact raw chat from deleted session (BR34)
    for (const req of draft.aiRequests) {
      if (req.visitorSessionId === visitorSessionId) {
        if (req.state === "QUEUED" || req.state === "RETRIEVING" || req.state === "GENERATING") {
          req.state = "CANCELLED";
        }
        req.questionText = "[DELETED_BY_VISITOR]";
      }
    }
    draft.deletionRequests.push({
      id: randomUUID(),
      subjectTokenHash: tokenHash,
      requestedAt: now.toISOString(),
      state: "COMPLETED",
      completedAt: now.toISOString(),
      tombstone: { visitorSessionId, journalKey: entry.journalKey },
    });
    draft.deletionJournals.push(entry);
  });
}
