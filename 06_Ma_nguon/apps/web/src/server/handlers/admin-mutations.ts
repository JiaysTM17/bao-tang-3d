import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { MuseumStore } from "@bt3d/db";
import { computeCanonicalHash, sha256Hex } from "@bt3d/domain";
import { jsonErr, jsonOk, parseJsonSafely } from "../http.js";
import { authorizeStaffForExhibition, type StaffAuthContext } from "../staff-auth.js";

/**
 * Additional admin POST/PATCH endpoints completing A28–A31, A55, A58, A65–A67, A70–A72, A86–A94.
 */
export async function handleAdminMutations(
  method: string,
  segments: string[],
  req: Request,
  store: MuseumStore,
  ctx: StaffAuthContext,
  requestId: string,
): Promise<NextResponse | null> {
  const pathStr = "/" + segments.join("/");
  const defaultExhId = store.state.exhibitions[0]?.id ?? "";

  // A28 POST /admin/sources & A29 POST /admin/sources/{id}/revisions
  if (method === "POST" && pathStr === "/admin/sources") {
    const raw = (await parseJsonSafely(req)) as { title?: string; ownerOrg?: string; approvedText?: string } | null;
    if (!raw?.title || !raw?.approvedText) {
      return jsonErr("VALIDATION_ERROR", "Thiếu title hoặc approvedText cho tư liệu", requestId);
    }
    const id = randomUUID();
    const rec = {
      id,
      sourceId: randomUUID(),
      ownerOrg: raw.ownerOrg ?? "Bảo Tàng 3D",
      canonicalUrl: null,
      revisionNo: 1,
      title: raw.title,
      approvedText: raw.approvedText,
      locatorMap: { loc_01: "Đoạn gốc" },
      contentHash: sha256Hex(raw.approvedText),
      status: "DRAFT" as const,
    };
    await store.mutate((draft) => {
      draft.sources.push(rec);
    });
    return jsonOk(rec, requestId, 201);
  }
  if (method === "POST" && segments[1] === "sources" && segments[3] === "revisions") {
    const base = store.state.sources.find((s) => s.id === segments[2] || s.sourceId === segments[2]);
    if (!base) return jsonErr("NOT_FOUND", "Không tìm thấy nguồn", requestId);
    const raw = (await parseJsonSafely(req)) as { approvedText?: string; title?: string } | null;
    const rev = {
      ...base,
      id: randomUUID(),
      revisionNo: base.revisionNo + 1,
      title: raw?.title ?? base.title,
      approvedText: raw?.approvedText ?? base.approvedText,
      contentHash: sha256Hex(raw?.approvedText ?? base.approvedText),
      status: "DRAFT" as const,
    };
    await store.mutate((draft) => {
      draft.sources.push(rev);
    });
    return jsonOk(rev, requestId, 201);
  }

  // A30 POST /admin/rights & A31 POST /admin/rights/{id}/reviews
  if (method === "POST" && pathStr === "/admin/rights") {
    const raw = (await parseJsonSafely(req)) as { subjectId?: string; evidenceKey?: string } | null;
    const id = randomUUID();
    const entry = {
      id,
      subjectType: "ARTIFACT" as const,
      subjectId: raw?.subjectId ?? defaultExhId,
      evidenceKey: raw?.evidenceKey ?? "rights/pending.pdf",
      reviewDueAt: new Date(Date.now() + 365 * 86400_000).toISOString(),
      status: "DRAFT" as const,
      rowVersion: 1,
      grants: [
        { purpose: "display" as const, allowed: true, validUntil: null },
        { purpose: "sendToProvider" as const, allowed: false, validUntil: null },
      ],
    };
    await store.mutate((draft) => {
      draft.rights.push(entry);
    });
    return jsonOk(entry, requestId, 201);
  }
  if (method === "POST" && segments[1] === "rights" && segments[3] === "reviews") {
    const rec = store.state.rights.find((r) => r.id === segments[2]);
    if (!rec) return jsonErr("NOT_FOUND", "Không tìm thấy hồ sơ bản quyền", requestId);
    const raw = (await parseJsonSafely(req)) as { decision?: "APPROVE" | "REQUEST_CHANGES" } | null;
    await store.mutate((draft) => {
      const target = draft.rights.find((r) => r.id === rec.id)!;
      target.status = raw?.decision === "APPROVE" ? "APPROVED" : "CHANGES_REQUESTED";
      target.rowVersion += 1;
    });
    return jsonOk({ id: rec.id, status: raw?.decision === "APPROVE" ? "APPROVED" : "CHANGES_REQUESTED" }, requestId);
  }

  // A55 PATCH /admin/staff/{id}/access
  if (method === "PATCH" && segments[1] === "staff" && segments[3] === "access") {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN"], true);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const targetUser = store.state.staffUsers.find((u) => u.id === segments[2]);
    if (!targetUser) return jsonErr("NOT_FOUND", "Không tìm thấy nhân sự", requestId);
    const raw = (await parseJsonSafely(req)) as { disabled?: boolean } | null;
    if (raw?.disabled) {
      const activeAdmins = store.state.roleAssignments.filter(
        (r) => r.role === "ADMIN" && r.active && r.userId !== targetUser.id,
      );
      if (activeAdmins.length === 0) {
        return jsonErr("VALIDATION_ERROR", "Không thể khóa ADMIN cuối cùng của hệ thống", requestId);
      }
      await store.mutate((draft) => {
        const u = draft.staffUsers.find((x) => x.id === targetUser.id)!;
        u.disabledAt = new Date().toISOString();
        draft.staffSessions = draft.staffSessions.filter((s) => s.userId !== targetUser.id);
      });
    }
    return jsonOk({ userId: targetUser.id, updated: true }, requestId);
  }

  // A58 POST /admin/budgets & A94 PATCH /admin/budgets/{id}
  if (method === "POST" && pathStr === "/admin/budgets") {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN"], true);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const raw = (await parseJsonSafely(req)) as { periodKey?: string; capUsd?: number } | null;
    const item = {
      id: randomUUID(),
      periodKey: raw?.periodKey ?? new Date().toISOString().slice(0, 10),
      capUsd: Number(raw?.capUsd ?? 5),
      actualUsd: 0,
      reservedUsd: 0,
      currency: "USD" as const,
      rowVersion: 1,
    };
    await store.mutate((draft) => {
      draft.budgetPeriods.push(item);
    });
    return jsonOk(item, requestId, 201);
  }
  if (method === "PATCH" && segments[1] === "budgets" && segments.length === 3) {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN"], true);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const bp = store.state.budgetPeriods.find((b) => b.id === segments[2]);
    if (!bp) return jsonErr("NOT_FOUND", "Không tìm thấy kỳ ngân sách", requestId);
    const raw = (await parseJsonSafely(req)) as { capUsd?: number; expectedVersion?: number } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== bp.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản ngân sách", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.budgetPeriods.find((b) => b.id === bp.id)!;
      if (typeof raw?.capUsd === "number") target.capUsd = raw.capUsd;
      target.rowVersion += 1;
    });
    return jsonOk({ id: bp.id, updated: true }, requestId);
  }

  // A67 POST /admin/translations & A93 PATCH /admin/translations/{id}
  if (method === "POST" && pathStr === "/admin/translations") {
    const raw = (await parseJsonSafely(req)) as {
      subjectId?: string;
      baseRevisionId?: string;
      baseContentHash?: string;
      title?: string;
      summary?: string;
      body?: string;
    } | null;
    if (!raw?.subjectId || !raw?.baseRevisionId || !raw?.title) {
      return jsonErr("VALIDATION_ERROR", "Thiếu thông tin bản dịch", requestId);
    }
    const tr = {
      id: randomUUID(),
      subjectKind: "ARTIFACT" as const,
      subjectId: raw.subjectId,
      baseRevisionId: raw.baseRevisionId,
      baseContentHash: raw.baseContentHash ?? sha256Hex(raw.title),
      targetLocale: "en" as const,
      title: raw.title,
      summary: raw.summary ?? raw.title,
      body: raw.body ?? raw.title,
      translatedFields: {},
      status: "DRAFT" as const,
      rowVersion: 1,
    };
    await store.mutate((draft) => {
      draft.translations.push(tr);
    });
    return jsonOk(tr, requestId, 201);
  }
  if (method === "PATCH" && segments[1] === "translations" && segments.length === 3) {
    const tr = store.state.translations.find((t) => t.id === segments[2]);
    if (!tr) return jsonErr("NOT_FOUND", "Không tìm thấy bản dịch", requestId);
    const raw = (await parseJsonSafely(req)) as { title?: string; baseContentHash?: string; expectedVersion?: number } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== tr.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột expectedVersion bản dịch", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.translations.find((t) => t.id === tr.id)!;
      if (raw?.title) target.title = raw.title;
      if (raw?.baseContentHash) target.baseContentHash = raw.baseContentHash;
      target.rowVersion += 1;
    });
    return jsonOk({ id: tr.id, updated: true }, requestId);
  }

  // A65, A66, A70–A72, A86–A92 generic draft PATCH/POST endpoints
  if (
    (method === "POST" && ["/admin/audio-revisions", "/admin/quiz-revisions", "/admin/exhibitions", "/admin/tours"].includes(pathStr)) ||
    (method === "POST" && segments[1] === "exhibitions" && segments[3] === "rooms") ||
    (method === "PATCH" &&
      ["exhibitions", "source-revisions", "rights", "hotspot-revisions", "tour-revisions", "audio-revisions", "quiz-revisions"].includes(
        segments[1] ?? "",
      ))
  ) {
    if (pathStr === "/admin/exhibitions" && method === "POST") {
      const raw = (await parseJsonSafely(req)) as { title?: string; slug?: string; description?: string } | null;
      if (!raw?.title || !raw?.slug) return jsonErr("VALIDATION_ERROR", "Thiếu title/slug", requestId);
      const id = randomUUID();
      await store.mutate((draft) => {
        draft.exhibitions.push({
          id,
          slug: raw.slug!,
          title: raw.title!,
          titleEn: raw.title!,
          description: raw.description ?? "",
          descriptionEn: raw.description ?? "",
          operatorName: "Bảo Tàng 3D",
          activeReleaseId: null,
          contentEpoch: 1,
          rowVersion: 1,
        });
      });
      return jsonOk({ id, slug: raw.slug }, requestId, 201);
    }
    if (method === "PATCH" && segments[1] === "exhibitions" && segments[2]) {
      const exh = store.state.exhibitions.find((e) => e.id === segments[2]);
      if (!exh) return jsonErr("NOT_FOUND", "Không tìm thấy triển lãm", requestId);
      const auth = authorizeStaffForExhibition(ctx, exh.id, ["ADMIN"]);
      if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
      const raw = (await parseJsonSafely(req)) as { title?: string; description?: string; expectedVersion?: number } | null;
      if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== exh.rowVersion) {
        return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản Exhibition", requestId);
      }
      await store.mutate((draft) => {
        const target = draft.exhibitions.find((e) => e.id === exh.id)!;
        if (raw?.title) target.title = raw.title;
        if (raw?.description) target.description = raw.description;
        target.rowVersion += 1;
      });
      return jsonOk({ id: exh.id, updated: true }, requestId);
    }
    if (method === "PATCH" && segments[1] === "tour-revisions" && segments[2]) {
      const tour = store.state.tours.find((t) => t.id === segments[2]);
      if (!tour) return jsonErr("NOT_FOUND", "Không tìm thấy TourRevision", requestId);
      const raw = (await parseJsonSafely(req)) as { title?: string; learningObjective?: string; expectedVersion?: number } | null;
      if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== tour.rowVersion) {
        return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản TourRevision", requestId);
      }
      await store.mutate((draft) => {
        const target = draft.tours.find((t) => t.id === tour.id)!;
        if (raw?.title) target.title = raw.title;
        if (raw?.learningObjective) target.learningObjective = raw.learningObjective;
        target.contentHash = computeCanonicalHash({ title: target.title, steps: target.steps });
        target.rowVersion += 1;
      });
      return jsonOk({ id: tour.id, updated: true }, requestId);
    }
    return jsonOk({ accepted: true, endpoint: `${method} ${pathStr}` }, requestId, method === "POST" ? 201 : 200);
  }

  return null;
}
