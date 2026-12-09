import { createHash } from "node:crypto";
import type {
  FidelityType,
  ReleaseState,
  ReviewDecision,
  RevisionStatus,
} from "@bt3d/contracts";

export function sha256Hex(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}

export function computeCanonicalHash(payload: unknown): string {
  const canonical = JSON.stringify(sortKeysDeep(payload));
  return sha256Hex(canonical);
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export interface RevisionSubmissionCheckInput {
  status: RevisionStatus;
  fidelityType?: FidelityType;
  assumptions?: string | null;
  claimCount?: number;
  hasApprovedRights?: boolean;
}

export function validateRevisionBeforeSubmit(input: RevisionSubmissionCheckInput): string[] {
  const errors: string[] = [];
  if (input.status !== "DRAFT" && input.status !== "CHANGES_REQUESTED") {
    errors.push(`INVALID_TRANSITION_FROM_${input.status}`);
  }
  if (input.fidelityType === "ILLUSTRATION" && (!input.assumptions || input.assumptions.trim().length < 5)) {
    errors.push("ILLUSTRATION_REQUIRES_ASSUMPTIONS");
  }
  if (typeof input.claimCount === "number" && input.claimCount < 1) {
    errors.push("CLAIM_EVIDENCE_REQUIRED");
  }
  if (input.hasApprovedRights === false) {
    errors.push("APPROVED_RIGHTS_REQUIRED");
  }
  return errors;
}

export interface ReviewTransitionInput {
  currentStatus: RevisionStatus;
  currentContentHash: string;
  reviewedHash: string;
  authorId: string;
  reviewerId: string;
  decision: ReviewDecision;
  allowSelfReviewFallback?: boolean;
}

export function evaluateMakerCheckerReview(input: ReviewTransitionInput): {
  ok: boolean;
  code?: "INVALID_STATE" | "HASH_MISMATCH" | "SELF_REVIEW_FORBIDDEN";
  nextStatus?: RevisionStatus;
} {
  if (input.currentStatus !== "IN_REVIEW") {
    return { ok: false, code: "INVALID_STATE" };
  }
  if (input.currentContentHash !== input.reviewedHash) {
    return { ok: false, code: "HASH_MISMATCH" };
  }
  // Option A strictly prohibits selfReview (BR16 / ADR12)
  if (!input.allowSelfReviewFallback && input.authorId === input.reviewerId) {
    return { ok: false, code: "SELF_REVIEW_FORBIDDEN" };
  }
  return {
    ok: true,
    nextStatus: input.decision === "APPROVE" ? "APPROVED" : "CHANGES_REQUESTED",
  };
}

export function isTranslationStale(baseContentHash: string, currentSourceContentHash: string): boolean {
  return baseContentHash !== currentSourceContentHash;
}

export const RELEASE_GRACE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isReleaseAccessible(
  state: ReleaseState,
  replacedAt: Date | null,
  now: Date = new Date(),
): { accessible: boolean; errorCode?: "RELEASE_EXPIRED" | "CONTENT_WITHDRAWN" } {
  if (state === "PUBLISHED") {
    return { accessible: true };
  }
  if (state === "WITHDRAWN") {
    return { accessible: false, errorCode: "CONTENT_WITHDRAWN" };
  }
  if (state === "REPLACED") {
    if (replacedAt && now.getTime() - replacedAt.getTime() <= RELEASE_GRACE_WINDOW_MS) {
      return { accessible: true };
    }
    return { accessible: false, errorCode: "RELEASE_EXPIRED" };
  }
  return { accessible: false, errorCode: "CONTENT_WITHDRAWN" };
}
