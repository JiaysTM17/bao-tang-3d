import { randomUUID } from "node:crypto";
import type { StaffRole } from "@bt3d/contracts";
import type { MuseumStore, StaffSessionRecord, StaffUserRecord } from "@bt3d/db";
import { evaluateScopeAndRole, generateOpaqueToken, sha256Hex } from "@bt3d/domain";
import { parseCookieHeader } from "./http.js";

export const STAFF_COOKIE_NAME = "bt3d_staff_session";

export interface StaffAuthContext {
  user: StaffUserRecord;
  session: StaffSessionRecord;
  roles: StaffRole[];
  assignedExhibitionIds: string[] | null;
}

export function resolveStaffContext(req: Request, store: MuseumStore): StaffAuthContext | null {
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const rawToken = cookies[STAFF_COOKIE_NAME] || bearer;
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const session = store.state.staffSessions.find((s) => s.tokenHash === tokenHash);
  if (!session || new Date(session.expiresAt).getTime() <= Date.now()) return null;

  const user = store.state.staffUsers.find((u) => u.id === session.userId);
  if (!user || user.disabledAt) return null;

  const assignments = store.state.roleAssignments.filter((ra) => ra.userId === user.id && ra.active);
  if (assignments.length === 0) return null;

  const isGlobalAdmin = assignments.some((a) => a.exhibitionId === null && a.role === "ADMIN");
  const roles = [...new Set(assignments.map((a) => a.role))];
  const assignedExhibitionIds = isGlobalAdmin
    ? null
    : assignments.map((a) => a.exhibitionId).filter((id): id is string => Boolean(id));

  return { user, session, roles, assignedExhibitionIds };
}

export async function createStaffSession(
  store: MuseumStore,
  user: StaffUserRecord,
  mfaVerified = false,
): Promise<{ session: StaffSessionRecord; rawToken: string }> {
  const rawToken = generateOpaqueToken("stf");
  const session: StaffSessionRecord = {
    id: randomUUID(),
    userId: user.id,
    tokenHash: sha256Hex(rawToken),
    mfaVerified,
    expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
  };
  await store.mutate((draft) => {
    draft.staffSessions.push(session);
  });
  return { session, rawToken };
}

export function authorizeStaffForExhibition(
  ctx: StaffAuthContext,
  exhibitionId: string,
  requiredRoles: StaffRole[],
  requireMfa = false,
): { ok: true } | { ok: false; status: 403 | 404; code: "FORBIDDEN" | "NOT_FOUND"; message: string } {
  const res = evaluateScopeAndRole({
    assignedExhibitionIds: ctx.assignedExhibitionIds,
    targetExhibitionId: exhibitionId,
    userRoles: ctx.roles,
    requiredRoles,
  });
  if (!res.allowed) {
    return {
      ok: false,
      status: res.status,
      code: res.code,
      message:
        res.code === "NOT_FOUND"
          ? "Không tìm thấy tài nguyên trong phạm vi triển lãm được giao"
          : "Tài khoản không đủ quyền thực hiện tác vụ này",
    };
  }
  if (requireMfa && !ctx.session.mfaVerified) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Yêu cầu xác thực MFA hai lớp cho tác vụ nhạy cảm",
    };
  }
  return { ok: true };
}
