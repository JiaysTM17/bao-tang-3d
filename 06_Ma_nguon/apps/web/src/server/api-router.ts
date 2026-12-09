import type { NextResponse } from "next/server";
import { getMuseumStore, type MuseumStore } from "@bt3d/db";
import { jsonErr, newRequestId } from "./http.js";
import { handleAdminMutations } from "./handlers/admin-mutations.js";
import { handlePublicRoutes } from "./handlers/public-routes.js";
import { handleStaffAndAdminRoutes } from "./handlers/staff-admin-routes.js";
import { resolveStaffContext } from "./staff-auth.js";

export async function dispatchApiV1(
  req: Request,
  segments: string[],
  customStore?: MuseumStore,
): Promise<NextResponse> {
  const requestId = newRequestId(req);
  const store = customStore ?? (await getMuseumStore());
  const method = req.method.toUpperCase();

  const publicRes = await handlePublicRoutes(method, segments, req, store, requestId);
  if (publicRes) return publicRes;

  const staffAdminRes = await handleStaffAndAdminRoutes(method, segments, req, store, requestId);
  if (staffAdminRes) return staffAdminRes;

  if (segments[0] === "admin") {
    const ctx = resolveStaffContext(req, store);
    if (!ctx) return jsonErr("UNAUTHORIZED", "Yêu cầu phiên nhân sự hợp lệ", requestId);
    const mutRes = await handleAdminMutations(method, segments, req, store, ctx, requestId);
    if (mutRes) return mutRes;
  }

  return jsonErr("NOT_FOUND", `Không tìm thấy endpoint /api/v1/${segments.join("/")}`, requestId);
}
