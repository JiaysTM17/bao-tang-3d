import { randomBytes, timingSafeEqual } from "node:crypto";
import type { StaffRole } from "@bt3d/contracts";
import { sha256Hex } from "./workflow.js";

/**
 * Anti-enumeration rule per BT04 / ADR22:
 * - Resource outside staff exhibition scope -> 404 NOT_FOUND
 * - Resource inside scope but caller lacks required role -> 403 FORBIDDEN
 */
export function evaluateScopeAndRole(params: {
  assignedExhibitionIds: string[] | null; // null => global admin
  targetExhibitionId: string;
  userRoles: StaffRole[];
  requiredRoles: StaffRole[];
}): { allowed: true } | { allowed: false; status: 404 | 403; code: "NOT_FOUND" | "FORBIDDEN" } {
  const { assignedExhibitionIds, targetExhibitionId, userRoles, requiredRoles } = params;
  const inScope =
    assignedExhibitionIds === null || assignedExhibitionIds.includes(targetExhibitionId);
  if (!inScope) {
    return { allowed: false, status: 404, code: "NOT_FOUND" };
  }
  const hasRole = userRoles.some((role) => requiredRoles.includes(role));
  if (!hasRole) {
    return { allowed: false, status: 403, code: "FORBIDDEN" };
  }
  return { allowed: true };
}

/**
 * Guest double-submit CSRF & Origin/Referer check per BT04 / ADR21.
 */
export function verifyGuestCsrfAndOrigin(params: {
  cookieToken: string | undefined;
  headerToken: string | undefined;
  originHeader: string | undefined;
  refererHeader: string | undefined;
  allowedOrigins: string[];
}): boolean {
  const { cookieToken, headerToken, originHeader, refererHeader, allowedOrigins } = params;
  if (!cookieToken || !headerToken || cookieToken.length < 16) return false;
  const a = Buffer.from(cookieToken, "utf8");
  const b = Buffer.from(headerToken, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  const candidate = originHeader || extractOrigin(refererHeader);
  if (!candidate) return false;
  return allowedOrigins.includes(candidate);
}

function extractOrigin(referer: string | undefined): string | null {
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

export function generateOpaqueToken(prefix = "tok"): string {
  return `${prefix}_${randomBytes(24).toString("base64url")}`;
}

export function createFeedbackReceipt(): { receiptToken: string; receiptHash: string } {
  const receiptToken = generateOpaqueToken("rtok");
  return {
    receiptToken,
    receiptHash: sha256Hex(receiptToken),
  };
}

export function verifyFeedbackReceipt(receiptToken: string, storedReceiptHash: string): boolean {
  const incomingHash = sha256Hex(receiptToken);
  const a = Buffer.from(incomingHash, "utf8");
  const b = Buffer.from(storedReceiptHash, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const RATE_LIMIT_WINDOWS = {
  SHORT_10M: { windowSeconds: 600, maxCount: 10 },
  DAILY_24H: { windowSeconds: 86400, maxCount: 40 },
} as const;

export function getRateLimitWindowStart(now: Date, windowSeconds: number): Date {
  const epochSeconds = Math.floor(now.getTime() / 1000);
  const bucketStart = Math.floor(epochSeconds / windowSeconds) * windowSeconds;
  return new Date(bucketStart * 1000);
}
