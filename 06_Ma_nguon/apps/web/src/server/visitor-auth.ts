import { randomUUID } from "node:crypto";
import type { MuseumStore, VisitorSessionRecord } from "@bt3d/db";
import { generateOpaqueToken, sha256Hex, verifyGuestCsrfAndOrigin } from "@bt3d/domain";
import { getAllowedOrigins, parseCookieHeader } from "./http.js";

export const VISITOR_COOKIE_NAME = "bt3d_visitor";
export const VISITOR_CSRF_COOKIE = "bt3d_csrf";

export function resolveVisitorSession(req: Request, store: MuseumStore): VisitorSessionRecord | null {
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const rawToken = cookies[VISITOR_COOKIE_NAME];
  if (!rawToken) return null;
  const tokenHash = sha256Hex(rawToken);
  const sess = store.state.visitorSessions.find((s) => s.tokenHash === tokenHash);
  if (!sess || sess.deletedAt) return null;
  if (new Date(sess.expiresAt).getTime() <= Date.now()) return null;
  return sess;
}

export async function issueVisitorSession(
  store: MuseumStore,
  noticeVersion = "v3.0",
): Promise<{ session: VisitorSessionRecord; rawToken: string; csrfToken: string }> {
  const rawToken = generateOpaqueToken("vis");
  const csrfToken = generateOpaqueToken("csrf");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const session: VisitorSessionRecord = {
    id: randomUUID(),
    tokenHash: sha256Hex(rawToken),
    csrfToken,
    noticeVersion,
    createdAt: now.toISOString(),
    expiresAt,
    deletedAt: null,
  };
  await store.mutate((draft) => {
    draft.visitorSessions.push(session);
  });
  return { session, rawToken, csrfToken };
}

export function validateVisitorCsrf(req: Request): boolean {
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  return verifyGuestCsrfAndOrigin({
    cookieToken: cookies[VISITOR_CSRF_COOKIE],
    headerToken: req.headers.get("x-csrf-token") ?? undefined,
    originHeader: req.headers.get("origin") ?? undefined,
    refererHeader: req.headers.get("referer") ?? undefined,
    allowedOrigins: getAllowedOrigins(req),
  });
}
