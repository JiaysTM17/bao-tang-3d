import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { getRateLimitWindowStart } from "@bt3d/domain";
import { findMonorepoRoot } from "./local-storage.js";
import { createSeedMuseumData } from "./seed-data.js";
import type { KnowledgeChunkRecord, MuseumStoreData } from "./types.js";
import {
  buildDeterministicEmbedding,
  computeRrfScore,
  cosineSimilarity,
  lexicalScore,
  normalizeVietnamese,
} from "./vietnamese.js";

export interface HybridRetrievalHit {
  chunk: KnowledgeChunkRecord;
  cosineScore: number;
  lexicalScore: number;
  rrfScore: number;
}

export function getDefaultWorkspaceRoot(): string {
  return findMonorepoRoot();
}

export function getDefaultLocalDbPath(): string {
  return path.resolve(findMonorepoRoot(), ".local-data", "museum-store.json");
}

export function resolveLocalDbPath(): string {
  return process.env.BT3D_LOCAL_DB_PATH
    ? path.resolve(process.env.BT3D_LOCAL_DB_PATH)
    : getDefaultLocalDbPath();
}

export function getDefaultLocalStorageDir(): string {
  return process.env.BT3D_LOCAL_STORAGE_DIR
    ? path.resolve(process.env.BT3D_LOCAL_STORAGE_DIR)
    : path.resolve(findMonorepoRoot(), ".local-data", "storage");
}

export class MuseumStore {
  private data: MuseumStoreData;
  private persistPath: string | null;
  private lastLoadedMtimeMs = 0;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(initial?: MuseumStoreData, persistPath: string | null = null, initialMtimeMs = 0) {
    this.data = initial ?? createSeedMuseumData();
    this.persistPath = persistPath;
    this.lastLoadedMtimeMs = initialMtimeMs;
  }

  static async openLocal(filePath: string): Promise<MuseumStore> {
    try {
      const [raw, info] = await Promise.all([readFile(filePath, "utf8"), stat(filePath)]);
      return new MuseumStore(JSON.parse(raw) as MuseumStoreData, filePath, info.mtimeMs);
    } catch {
      const store = new MuseumStore(createSeedMuseumData(), filePath);
      await store.persist();
      return store;
    }
  }

  async reloadIfChanged(): Promise<boolean> {
    if (!this.persistPath) return false;
    try {
      const info = await stat(this.persistPath);
      if (info.mtimeMs > this.lastLoadedMtimeMs) {
        const raw = await readFile(this.persistPath, "utf8");
        this.data = JSON.parse(raw) as MuseumStoreData;
        this.lastLoadedMtimeMs = info.mtimeMs;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  get state(): MuseumStoreData {
    return this.data;
  }

  async mutate<T>(fn: (draft: MuseumStoreData) => T | Promise<T>): Promise<T> {
    await this.reloadIfChanged();
    const result = await fn(this.data);
    await this.persist();
    return result;
  }

  async persist(): Promise<void> {
    if (!this.persistPath) return;
    const target = this.persistPath;
    this.writeQueue = this.writeQueue.then(async () => {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, JSON.stringify(this.data, null, 2), "utf8");
      const info = await stat(target);
      this.lastLoadedMtimeMs = info.mtimeMs;
    });
    await this.writeQueue;
  }

  /**
   * Atomic RateLimitBucket increment matching SQL_RATE_LIMIT_UPSERT (BT04 / ADR17).
   */
  async incrementRateLimit(
    scopeKey: string,
    windowSeconds: number,
    maxCount: number,
    now: Date = new Date(),
  ): Promise<{ allowed: boolean; count: number; retryAfterSeconds: number }> {
    const windowStart = getRateLimitWindowStart(now, windowSeconds);
    const windowStartIso = windowStart.toISOString();
    const expiresAt = new Date(windowStart.getTime() + windowSeconds * 1000);
    const retryAfterSeconds = Math.max(1, Math.ceil((expiresAt.getTime() - now.getTime()) / 1000));

    return this.mutate((draft) => {
      draft.rateLimitBuckets = draft.rateLimitBuckets.filter(
        (b) => new Date(b.expiresAt).getTime() > now.getTime(),
      );
      let bucket = draft.rateLimitBuckets.find(
        (b) =>
          b.scopeKey === scopeKey &&
          b.windowStart === windowStartIso &&
          b.windowSeconds === windowSeconds,
      );
      if (!bucket) {
        bucket = {
          scopeKey,
          windowStart: windowStartIso,
          windowSeconds,
          count: 0,
          expiresAt: expiresAt.toISOString(),
        };
        draft.rateLimitBuckets.push(bucket);
      }
      bucket.count += 1;
      return {
        allowed: bucket.count <= maxCount,
        count: bucket.count,
        retryAfterSeconds: bucket.count <= maxCount ? 0 : retryAfterSeconds,
      };
    });
  }

  /**
   * Hybrid Vietnamese FTS + Vector + RRF (k=60) retrieval over authorized sendToProvider chunks.
   */
  retrieveKnowledgeHybrid(params: {
    generationId: string;
    query: string;
    queryEmbedding?: number[];
    artifactRevisionId?: string;
    topK?: number;
  }): HybridRetrievalHit[] {
    const topK = params.topK ?? 6;
    const qEmb = params.queryEmbedding ?? buildDeterministicEmbedding(params.query);
    const candidates = this.data.knowledgeChunks.filter(
      (c) =>
        c.generationId === params.generationId &&
        c.sendToProvider &&
        (!params.artifactRevisionId || c.artifactRevisionId === params.artifactRevisionId),
    );
    if (candidates.length === 0) return [];

    const scored = candidates.map((chunk) => ({
      chunk,
      cosineScore: cosineSimilarity(qEmb, chunk.embedding),
      lexicalScore: lexicalScore(params.query, chunk.normalizedText),
    }));

    const byLex = [...scored]
      .filter((s) => s.lexicalScore > 0)
      .sort((a, b) => b.lexicalScore - a.lexicalScore);
    const byVec = [...scored].sort((a, b) => b.cosineScore - a.cosineScore);

    const lexRank = new Map(byLex.map((item, idx) => [item.chunk.id, idx + 1]));
    const vecRank = new Map(byVec.map((item, idx) => [item.chunk.id, idx + 1]));

    return scored
      .map((item) => ({
        ...item,
        rrfScore: computeRrfScore(
          lexRank.get(item.chunk.id) ?? null,
          vecRank.get(item.chunk.id) ?? null,
          60,
        ),
      }))
      .sort((a, b) => b.rrfScore - a.rrfScore || b.cosineScore - a.cosineScore)
      .slice(0, topK);
  }

  searchPublishedArtifacts(params: {
    releaseId: string;
    q?: string;
    roomCode?: string;
    material?: string;
    fidelity?: string;
  }) {
    const release = this.data.releases.find((r) => r.id === params.releaseId);
    if (!release) return [];
    const allowedIds = new Set(release.artifactRevisionIds);
    const normQ = params.q ? normalizeVietnamese(params.q) : "";

    return this.data.artifactRevisions
      .filter((rev) => allowedIds.has(rev.id))
      .map((rev) => {
        const artifact = this.data.artifacts.find((a) => a.id === rev.artifactId)!;
        return { rev, artifact };
      })
      .filter(({ artifact }) => !artifact.archivedAt)
      .filter(({ artifact }) => !params.roomCode || artifact.zoneCode === params.roomCode)
      .filter(({ rev }) => !params.material || rev.materialCodes.includes(params.material))
      .filter(({ rev }) => !params.fidelity || rev.fidelityType === params.fidelity)
      .filter(({ rev, artifact }) => {
        if (!normQ) return true;
        const haystack = normalizeVietnamese(
          `${artifact.stableCode} ${rev.title} ${rev.summary} ${rev.periodLabel} ${rev.aliases.join(" ")}`,
        );
        return haystack.includes(normQ);
      });
  }
}

let globalStorePromise: Promise<MuseumStore> | null = null;

export async function getMuseumStore(): Promise<MuseumStore> {
  if (!globalStorePromise) {
    const dbPath = process.env.BT3D_LOCAL_DB_PATH
      ? path.resolve(process.env.BT3D_LOCAL_DB_PATH)
      : getDefaultLocalDbPath();
    globalStorePromise = MuseumStore.openLocal(dbPath);
  }
  const store = await globalStorePromise;
  await store.reloadIfChanged();
  return store;
}

export function resetMuseumStoreForTest(store?: MuseumStore): void {
  globalStorePromise = store ? Promise.resolve(store) : null;
}
