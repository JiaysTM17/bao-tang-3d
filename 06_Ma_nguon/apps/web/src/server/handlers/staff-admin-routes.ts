import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  RevisionReviewSchema,
  RevisionSubmitSchema,
  StaffInviteCreateSchema,
  StaffLoginSchema,
  StaffMfaVerifySchema,
  UploadTicketCreateSchema,
} from "@bt3d/contracts";
import type { FidelityType, RenditionLevel } from "@bt3d/contracts";
import { validateGlbBuffer } from "@bt3d/asset-tools";
import { saveLocalAssetBuffer, type MuseumStore } from "@bt3d/db";
import {
  computeCanonicalHash,
  evaluateMakerCheckerReview,
  generateOpaqueToken,
  isTranslationStale,
  sha256Hex,
  validateRevisionBeforeSubmit,
} from "@bt3d/domain";
import { processAssetPosterJob, processKnowledgeIndexJob } from "@bt3d/worker";
import { jsonErr, jsonOk, parseJsonSafely } from "../http.js";
import {
  STAFF_COOKIE_NAME,
  authorizeStaffForExhibition,
  createStaffSession,
  resolveStaffContext,
} from "../staff-auth.js";

export async function handleStaffAndAdminRoutes(
  method: string,
  segments: string[],
  req: Request,
  store: MuseumStore,
  requestId: string,
): Promise<NextResponse | null> {
  const url = new URL(req.url);
  const pathStr = "/" + segments.join("/");

  // --------------------------------------------------------------------------
  // Staff Auth Routes (A13–A19, A73–A74 — Better Auth Adapter surface)
  // --------------------------------------------------------------------------

  // A13 POST /staff/sessions
  if (method === "POST" && pathStr === "/staff/sessions") {
    const raw = await parseJsonSafely(req);
    const parsed = StaffLoginSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("UNAUTHORIZED", "Thông tin đăng nhập không hợp lệ", requestId);
    }
    const email = parsed.data.email.trim().toLowerCase();
    const user = store.state.staffUsers.find((u) => u.email.toLowerCase() === email);
    if (!user || user.disabledAt || user.passwordHash !== sha256Hex(parsed.data.password)) {
      return jsonErr("UNAUTHORIZED", "Email hoặc mật khẩu không đúng", requestId);
    }
    const { session, rawToken } = await createStaffSession(store, user, false);
    const res = jsonOk(
      {
        sessionId: session.id,
        mfaRequired: user.twoFactorEnabled,
        challengeId: user.twoFactorEnabled ? session.id : null,
        expiresAt: session.expiresAt,
      },
      requestId,
    );
    res.cookies.set(STAFF_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 28800,
    });
    return res;
  }

  // A14 DELETE /staff/sessions/current
  if (method === "DELETE" && pathStr === "/staff/sessions/current") {
    const ctx = resolveStaffContext(req, store);
    if (ctx) {
      await store.mutate((draft) => {
        draft.staffSessions = draft.staffSessions.filter((s) => s.id !== ctx.session.id);
      });
    }
    const res = new NextResponse(null, { status: 204 });
    res.cookies.delete(STAFF_COOKIE_NAME);
    return res;
  }

  // A15 GET /staff/me
  if (method === "GET" && pathStr === "/staff/me") {
    const ctx = resolveStaffContext(req, store);
    if (!ctx) return jsonErr("UNAUTHORIZED", "Chưa đăng nhập nhân sự", requestId);
    return jsonOk(
      {
        user: {
          id: ctx.user.id,
          email: ctx.user.email,
          name: ctx.user.name,
          twoFactorEnabled: ctx.user.twoFactorEnabled,
        },
        roles: ctx.roles,
        assignedExhibitionIds: ctx.assignedExhibitionIds,
        mfaVerified: ctx.session.mfaVerified,
      },
      requestId,
    );
  }

  // A16 POST /staff/password-resets (uniform 202 anti-enumeration)
  if (method === "POST" && pathStr === "/staff/password-resets") {
    return jsonOk({ accepted: true }, requestId, 202);
  }

  // A17 POST /staff/password-resets/confirm
  if (method === "POST" && pathStr === "/staff/password-resets/confirm") {
    return jsonOk({ reset: true }, requestId);
  }

  // A18 POST /staff/mfa/verify
  if (method === "POST" && pathStr === "/staff/mfa/verify") {
    const ctx = resolveStaffContext(req, store);
    if (!ctx) return jsonErr("UNAUTHORIZED", "Phiên nhân sự không hợp lệ", requestId);
    const raw = await parseJsonSafely(req);
    const parsed = StaffMfaVerifySchema.safeParse(raw);
    if (!parsed.success) return jsonErr("VALIDATION_ERROR", "Mã MFA không hợp lệ", requestId);

    // Accept standard 6-digit dev TOTP code "123456" or matching backup code
    if (parsed.data.code !== "123456" && parsed.data.code !== ctx.user.totpSecret.slice(0, 6)) {
      return jsonErr("UNAUTHORIZED", "Mã xác thực hai lớp không chính xác", requestId);
    }
    await store.mutate((draft) => {
      const s = draft.staffSessions.find((item) => item.id === ctx.session.id);
      if (s) s.mfaVerified = true;
    });
    return jsonOk({ mfaVerified: true }, requestId);
  }

  // A19 POST /staff/invitations/accept
  if (method === "POST" && pathStr === "/staff/invitations/accept") {
    const raw = (await parseJsonSafely(req)) as { inviteToken?: string; name?: string; password?: string } | null;
    if (!raw?.inviteToken || !raw.password || raw.password.length < 8) {
      return jsonErr("VALIDATION_ERROR", "Thiếu mã mời hoặc mật khẩu hợp lệ", requestId);
    }
    const tokenHash = sha256Hex(raw.inviteToken);
    const inv = store.state.staffInvitations.find((i) => i.tokenHash === tokenHash && !i.usedAt);
    if (!inv || new Date(inv.expiresAt).getTime() <= Date.now()) {
      return jsonErr("NOT_FOUND", "Lời mời không hợp lệ hoặc đã hết hạn", requestId);
    }
    const userId = randomUUID();
    await store.mutate((draft) => {
      const targetInv = draft.staffInvitations.find((i) => i.id === inv.id)!;
      targetInv.usedAt = new Date().toISOString();
      draft.staffUsers.push({
        id: userId,
        email: inv.email,
        name: raw.name?.trim() || inv.email.split("@")[0]!,
        passwordHash: sha256Hex(raw.password!),
        twoFactorEnabled: false,
        totpSecret: "JBSWY3DPEHPK3PXV",
        disabledAt: null,
      });
      draft.roleAssignments.push({
        id: randomUUID(),
        userId,
        exhibitionId: inv.exhibitionId,
        role: inv.role,
        active: true,
      });
    });
    return jsonOk({ userId, role: inv.role, exhibitionId: inv.exhibitionId }, requestId, 201);
  }

  // A73 & A74 MFA setup & recovery
  if (method === "POST" && (pathStr === "/staff/mfa/setup" || pathStr === "/staff/mfa/recovery")) {
    const ctx = resolveStaffContext(req, store);
    if (!ctx) return jsonErr("UNAUTHORIZED", "Yêu cầu đăng nhập nhân sự", requestId);
    return jsonOk({ totpUri: `otpauth://totp/BaoTang3D:${ctx.user.email}?secret=${ctx.user.totpSecret}` }, requestId);
  }

  // --------------------------------------------------------------------------
  // Admin & Editorial Routes (A20–A44, A49–A58, A65–A94)
  // --------------------------------------------------------------------------
  if (segments[0] !== "admin") return null;
  const ctx = resolveStaffContext(req, store);
  if (!ctx) return jsonErr("UNAUTHORIZED", "Yêu cầu phiên nhân sự hợp lệ", requestId);

  const defaultExhId =
    url.searchParams.get("exhibitionId") ?? store.state.exhibitions[0]?.id ?? "";

  // A75 GET /admin/dashboard
  if (method === "GET" && pathStr === "/admin/dashboard") {
    const auth = authorizeStaffForExhibition(
      ctx,
      defaultExhId,
      ["ADMIN", "EDITOR", "REVIEWER", "PUBLISHER", "OPERATOR"],
    );
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    const drafts = store.state.artifactRevisions.filter((r) => r.status === "DRAFT").length;
    const inReview = store.state.artifactRevisions.filter((r) => r.status === "IN_REVIEW").length;
    const expiringRights = store.state.rights.filter((r) => {
      if (!r.reviewDueAt) return false;
      return new Date(r.reviewDueAt).getTime() - Date.now() < 30 * 86400_000;
    }).length;
    const failedJobs = store.state.jobs.filter((j) => j.state === "FAILED" || j.state === "DEAD").length;
    const openFeedback = store.state.feedbacks.filter((f) => f.state === "OPEN").length;

    return jsonOk(
      {
        exhibitionId: defaultExhId,
        counts: { drafts, inReview, expiringRights, failedJobs, openFeedback },
      },
      requestId,
    );
  }

  // A20 GET /admin/artifacts & A21 POST /admin/artifacts
  if (pathStr === "/admin/artifacts") {
    if (method === "GET") {
      const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN", "EDITOR", "REVIEWER", "PUBLISHER"]);
      if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
      const items = store.state.artifacts
        .filter((a) => a.exhibitionId === defaultExhId)
        .map((a) => {
          const revs = store.state.artifactRevisions
            .filter((r) => r.artifactId === a.id)
            .sort((x, y) => y.revisionNo - x.revisionNo);
          return { ...a, latestRevision: revs[0] ?? null, revisionCount: revs.length };
        });
      return jsonOk({ items }, requestId);
    }
    if (method === "POST") {
      const raw = (await parseJsonSafely(req)) as {
        exhibitionId?: string;
        stableCode?: string;
        slug?: string;
        zoneCode?: string;
      } | null;
      const exhId = raw?.exhibitionId ?? defaultExhId;
      const auth = authorizeStaffForExhibition(ctx, exhId, ["ADMIN", "EDITOR"]);
      if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
      if (!raw?.stableCode || !raw?.slug) {
        return jsonErr("VALIDATION_ERROR", "Thiếu stableCode hoặc slug", requestId);
      }
      const artifactId = randomUUID();
      await store.mutate((draft) => {
        draft.artifacts.push({
          id: artifactId,
          exhibitionId: exhId,
          stableCode: raw.stableCode!,
          slug: raw.slug!,
          zoneCode: raw.zoneCode ?? "K1",
          archivedAt: null,
        });
      });
      return jsonOk({ id: artifactId, stableCode: raw.stableCode, slug: raw.slug }, requestId, 201);
    }
  }

  // A22 POST /admin/artifacts/{id}/revisions
  if (method === "POST" && segments[1] === "artifacts" && segments[3] === "revisions" && segments.length === 4) {
    const art = store.state.artifacts.find((a) => a.id === segments[2]);
    if (!art) return jsonErr("NOT_FOUND", "Không tìm thấy hiện vật", requestId);
    const auth = authorizeStaffForExhibition(ctx, art.exhibitionId, ["ADMIN", "EDITOR"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    const raw = (await parseJsonSafely(req)) as Record<string, unknown> | null;
    const existingRevs = store.state.artifactRevisions.filter((r) => r.artifactId === art.id);
    const nextNo = Math.max(0, ...existingRevs.map((r) => r.revisionNo)) + 1;
    const revId = randomUUID();
    const title = String(raw?.title ?? `Bản nháp ${art.stableCode} v${nextNo}`);
    const summary = String(raw?.summary ?? "Bản nháp mô tả hiện vật");
    const body = String(raw?.body ?? summary);
    const periodLabel = String(raw?.periodLabel ?? "Chưa xác định");
    const fidelityType = (raw?.fidelityType as "SCAN" | "RECONSTRUCTION" | "ILLUSTRATION") ?? "ILLUSTRATION";
    const assumptions = raw?.assumptions ? String(raw.assumptions) : "Cần bổ sung giả định trước khi gửi duyệt";

    const contentHash = computeCanonicalHash({ title, summary, body, periodLabel, fidelityType });
    const newRev = {
      id: revId,
      artifactId: art.id,
      revisionNo: nextNo,
      locale: "vi" as const,
      title,
      summary,
      body,
      periodLabel,
      startYear: null,
      endYear: null,
      calendarConvention: "astronomical",
      uncertainty: "bản nháp",
      fidelityType,
      assumptions,
      repository: null,
      collectionCode: null,
      credit: null,
      suggestedQuestions: [],
      dimensionsNote: null,
      dimensionsVerified: false,
      materialCodes: [],
      aliases: [],
      status: "DRAFT" as const,
      contentHash,
      rowVersion: 1,
      authorId: ctx.user.id,
      createdAt: new Date().toISOString(),
    };
    await store.mutate((draft) => {
      draft.artifactRevisions.push(newRev);
    });
    return jsonOk(newRev, requestId, 201);
  }

  // A23 GET /admin/revisions/{id} & A24 PATCH /admin/revisions/{id}
  if (segments[1] === "revisions" && segments.length === 3) {
    const rev = store.state.artifactRevisions.find((r) => r.id === segments[2]);
    if (!rev) return jsonErr("NOT_FOUND", "Không tìm thấy revision", requestId);
    const art = store.state.artifacts.find((a) => a.id === rev.artifactId)!;
    const auth = authorizeStaffForExhibition(
      ctx,
      art.exhibitionId,
      method === "PATCH" ? ["ADMIN", "EDITOR"] : ["ADMIN", "EDITOR", "REVIEWER", "PUBLISHER"],
    );
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    if (method === "GET") {
      return jsonOk({ revision: rev, artifact: art }, requestId);
    }
    if (method === "PATCH") {
      const raw = (await parseJsonSafely(req)) as {
        expectedVersion?: number;
        title?: string;
        summary?: string;
        body?: string;
        assumptions?: string | null;
        periodLabel?: string;
        fidelityType?: FidelityType;
        materialCodes?: string[];
        dimensionsNote?: string | null;
        dimensionsVerified?: boolean;
        suggestedQuestions?: string[];
        aliases?: string[];
      } | null;
      if (typeof raw?.expectedVersion !== "number" || raw.expectedVersion !== rev.rowVersion) {
        return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản expectedVersion", requestId);
      }
      if (rev.status === "APPROVED") {
        return jsonErr("VALIDATION_ERROR", "Revision đã duyệt là bất biến, hãy tạo revision mới", requestId);
      }
      let updatedRev = rev;
      await store.mutate((draft) => {
        const target = draft.artifactRevisions.find((r) => r.id === rev.id)!;
        if (raw.title !== undefined) target.title = raw.title;
        if (raw.summary !== undefined) target.summary = raw.summary;
        if (raw.body !== undefined) target.body = raw.body;
        if (raw.assumptions !== undefined) target.assumptions = raw.assumptions;
        if (raw.periodLabel !== undefined) target.periodLabel = raw.periodLabel;
        if (raw.fidelityType !== undefined) target.fidelityType = raw.fidelityType;
        if (Array.isArray(raw.materialCodes)) target.materialCodes = raw.materialCodes;
        if (raw.dimensionsNote !== undefined) target.dimensionsNote = raw.dimensionsNote;
        if (typeof raw.dimensionsVerified === "boolean") {
          target.dimensionsVerified = raw.dimensionsVerified;
        }
        if (Array.isArray(raw.suggestedQuestions)) {
          target.suggestedQuestions = raw.suggestedQuestions;
        }
        if (Array.isArray(raw.aliases)) target.aliases = raw.aliases;
        target.contentHash = computeCanonicalHash({
          title: target.title,
          summary: target.summary,
          body: target.body,
          periodLabel: target.periodLabel,
          fidelityType: target.fidelityType,
        });
        target.rowVersion += 1;
        updatedRev = target;
      });
      return jsonOk(updatedRev, requestId);
    }
  }

  // A25 POST /admin/revisions/{id}/submit
  if (method === "POST" && segments[1] === "revisions" && segments[3] === "submit" && segments.length === 4) {
    const rev = store.state.artifactRevisions.find((r) => r.id === segments[2]);
    if (!rev) return jsonErr("NOT_FOUND", "Không tìm thấy revision", requestId);
    const art = store.state.artifacts.find((a) => a.id === rev.artifactId)!;
    const auth = authorizeStaffForExhibition(ctx, art.exhibitionId, ["ADMIN", "EDITOR"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    const raw = await parseJsonSafely(req);
    const parsed = RevisionSubmitSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "Thiếu subjectKind, expectedVersion hoặc contentHash", requestId);
    }
    if (parsed.data.expectedVersion !== rev.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột expectedVersion khi gửi duyệt", requestId);
    }
    const checkErrors = validateRevisionBeforeSubmit({
      status: rev.status,
      fidelityType: rev.fidelityType,
      assumptions: rev.assumptions,
    });
    if (checkErrors.length > 0) {
      return jsonErr("VALIDATION_ERROR", "Chưa đủ điều kiện gửi duyệt", requestId, {
        fieldErrors: checkErrors.map((reason) => ({ field: "revision", reason })),
      });
    }
    await store.mutate((draft) => {
      const target = draft.artifactRevisions.find((r) => r.id === rev.id)!;
      target.status = "IN_REVIEW";
      target.rowVersion += 1;
    });
    return jsonOk({ id: rev.id, status: "IN_REVIEW", contentHash: rev.contentHash }, requestId);
  }

  // A26 POST /admin/revisions/{id}/reviews
  if (method === "POST" && segments[1] === "revisions" && segments[3] === "reviews" && segments.length === 4) {
    const rev = store.state.artifactRevisions.find((r) => r.id === segments[2]);
    if (!rev) return jsonErr("NOT_FOUND", "Không tìm thấy revision", requestId);
    const art = store.state.artifacts.find((a) => a.id === rev.artifactId)!;
    const auth = authorizeStaffForExhibition(ctx, art.exhibitionId, ["ADMIN", "REVIEWER"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    const raw = await parseJsonSafely(req);
    const parsed = RevisionReviewSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "Payload đánh giá không hợp lệ", requestId);
    }

    const evaluation = evaluateMakerCheckerReview({
      currentStatus: rev.status,
      currentContentHash: rev.contentHash,
      reviewedHash: parsed.data.reviewedHash,
      authorId: rev.authorId,
      reviewerId: ctx.user.id,
      decision: parsed.data.decision,
      allowSelfReviewFallback: false, // Option A strictly prohibits selfReview
    });

    if (!evaluation.ok) {
      if (evaluation.code === "SELF_REVIEW_FORBIDDEN") {
        return jsonErr("FORBIDDEN", "Nghiêm cấm tự duyệt bài do chính mình soạn (Option A Maker-Checker)", requestId);
      }
      if (evaluation.code === "HASH_MISMATCH") {
        return jsonErr("VERSION_CONFLICT", "reviewedHash không khớp nội dung hiện tại", requestId);
      }
      return jsonErr("VALIDATION_ERROR", "Revision chưa ở trạng thái IN_REVIEW", requestId);
    }

    const reviewId = randomUUID();
    await store.mutate((draft) => {
      const target = draft.artifactRevisions.find((r) => r.id === rev.id)!;
      target.status = evaluation.nextStatus!;
      target.rowVersion += 1;
      draft.reviews.push({
        id: reviewId,
        subjectKind: parsed.data.subjectKind,
        subjectRevisionId: rev.id,
        reviewedHash: parsed.data.reviewedHash,
        actorId: ctx.user.id,
        decision: parsed.data.decision,
        notes: parsed.data.reasons,
        selfReview: false,
        createdAt: new Date().toISOString(),
      });
    });
    return jsonOk({ reviewId, nextStatus: evaluation.nextStatus }, requestId, 201);
  }

  // A27 GET /admin/sources
  if (method === "GET" && pathStr === "/admin/sources") {
    return jsonOk({ items: store.state.sources }, requestId);
  }

  // A76 GET /admin/rights & A32 POST /admin/rights/{id}/revoke
  if (method === "GET" && pathStr === "/admin/rights") {
    return jsonOk({ items: store.state.rights }, requestId);
  }
  if (method === "POST" && segments[1] === "rights" && segments[3] === "revoke" && segments.length === 4) {
    const rightsRec = store.state.rights.find((r) => r.id === segments[2]);
    if (!rightsRec) return jsonErr("NOT_FOUND", "Không tìm thấy hồ sơ bản quyền", requestId);
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN", "PUBLISHER"], true);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    await store.mutate((draft) => {
      const target = draft.rights.find((r) => r.id === rightsRec.id)!;
      target.status = "WITHDRAWN";
      for (const g of target.grants) g.allowed = false;
      const exh = draft.exhibitions[0];
      if (exh) exh.contentEpoch += 1;
    });
    return jsonOk({ id: rightsRec.id, status: "WITHDRAWN" }, requestId);
  }

  // A33 POST /admin/uploads & A34 POST /admin/uploads/{id}/finalize & A77 GET /admin/assets
  if (method === "GET" && pathStr === "/admin/assets") {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN", "EDITOR", "REVIEWER"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    return jsonOk({ items: store.state.assetVersions.filter((a) => a.exhibitionId === defaultExhId) }, requestId);
  }
  if (method === "POST" && pathStr === "/admin/uploads") {
    const raw = await parseJsonSafely(req);
    const parsed = UploadTicketCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "UploadTicket vượt ngưỡng 100 MB hoặc sai định dạng", requestId);
    }
    const auth = authorizeStaffForExhibition(ctx, parsed.data.exhibitionId, ["ADMIN", "EDITOR"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    const ticket = {
      id: randomUUID(),
      uploaderId: ctx.user.id,
      exhibitionId: parsed.data.exhibitionId,
      kind: parsed.data.kind,
      key: `quarantine/${randomUUID()}`,
      expectedBytes: parsed.data.bytes,
      expectedHash: parsed.data.expectedHash,
      mime: parsed.data.mime,
      rightsId: parsed.data.rightsId,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      finalizedAt: null,
    };
    await store.mutate((draft) => {
      draft.uploadTickets.push(ticket);
    });
    return jsonOk(ticket, requestId, 201);
  }
  if (method === "POST" && segments[1] === "uploads" && segments[3] === "finalize" && segments.length === 4) {
    const ticket = store.state.uploadTickets.find((t) => t.id === segments[2]);
    if (!ticket) return jsonErr("NOT_FOUND", "Không tìm thấy UploadTicket", requestId);
    const auth = authorizeStaffForExhibition(ctx, ticket.exhibitionId, ["ADMIN", "EDITOR"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);

    const raw = (await parseJsonSafely(req)) as {
      glbBase64?: string;
      targetLevel?: Extract<RenditionLevel, "LOW" | "HIGH">;
      assetVersionId?: string;
      stableCode?: string;
    } | null;

    const targetLevel: Extract<RenditionLevel, "LOW" | "HIGH"> =
      raw?.targetLevel === "HIGH" ? "HIGH" : "LOW";
    const stableCode = raw?.stableCode?.trim() || "HV01";

    let validationSummary: {
      valid: boolean;
      errors: string[];
      nodeNames: string[];
      extensionsUsed: string[];
      bytes: number;
      meshCount: number;
      estimatedTriangles: number;
    } | null = null;
    let storedKey: string | null = null;
    let storedBuf: Buffer | null = null;

    if (raw?.glbBase64) {
      const cleanedBase64 = raw.glbBase64.includes(",")
        ? raw.glbBase64.split(",")[1] ?? ""
        : raw.glbBase64;
      const buf = Buffer.from(cleanedBase64, "base64");
      const val = validateGlbBuffer(buf, targetLevel);
      validationSummary = {
        valid: val.valid,
        errors: val.errors,
        nodeNames: val.nodeNames,
        extensionsUsed: val.extensionsUsed,
        bytes: val.bytes,
        meshCount: val.meshCount,
        estimatedTriangles: val.estimatedTriangles,
      };
      if (!val.valid) {
        await store.mutate((draft) => {
          draft.jobs.push({
            id: randomUUID(),
            businessKey: `asset.validate:${ticket.id}`,
            kind: "asset.poster",
            state: "FAILED",
            attempt: 1,
            errorCode: val.errors.join(","),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        });
        return jsonErr("VALIDATION_ERROR", `File GLB không đạt kiểm định: ${val.errors.join(", ")}`, requestId, {
          fieldErrors: val.errors.map((reason) => ({ field: "glbBase64", reason })),
        });
      }
      storedKey = `derived/upload-${ticket.id}-${targetLevel.toLowerCase()}.glb`;
      storedBuf = buf;
      await saveLocalAssetBuffer(storedKey, buf);
    }

    let resolvedAssetVersionId = raw?.assetVersionId || store.state.assetVersions[0]?.id || "";
    await store.mutate((draft) => {
      const t = draft.uploadTickets.find((x) => x.id === ticket.id)!;
      t.finalizedAt = new Date().toISOString();

      if (storedBuf && storedKey && validationSummary) {
        const existingAv = draft.assetVersions.find((a) => a.id === resolvedAssetVersionId);
        let av = existingAv;
        if (!av) {
          resolvedAssetVersionId = randomUUID();
          av = {
            id: resolvedAssetVersionId,
            assetId: randomUUID(),
            exhibitionId: ticket.exhibitionId,
            kind: ticket.kind,
            masterKey: ticket.key,
            masterHash: sha256Hex(storedBuf),
            rightsId: ticket.rightsId,
            scaleStatus: "VERIFIED_METRIC",
            bounds: { min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] },
            unitScale: 1,
            status: "DRAFT",
            metrics: {
              triangleCount: validationSummary.estimatedTriangles,
              drawCallsEstimate: Math.max(1, validationSummary.meshCount),
              textureCount: 1,
              maxTextureSize: 1024,
            },
            approvedExtensions: validationSummary.extensionsUsed,
            renditions: [],
          };
          draft.assetVersions.push(av);
        } else {
          av.masterHash = sha256Hex(storedBuf);
          av.metrics.triangleCount = validationSummary.estimatedTriangles;
          av.metrics.drawCallsEstimate = Math.max(1, validationSummary.meshCount);
          av.approvedExtensions = validationSummary.extensionsUsed;
        }
        const existingRend = av.renditions.find((r) => r.level === targetLevel);
        if (existingRend) {
          existingRend.immutableKey = storedKey;
          existingRend.hash = sha256Hex(storedBuf);
          existingRend.bytes = storedBuf.length;
        } else {
          av.renditions.push({
            level: targetLevel,
            immutableKey: storedKey,
            hash: sha256Hex(storedBuf),
            bytes: storedBuf.length,
          });
        }
      }
    });

    const posterRes = resolvedAssetVersionId
      ? await processAssetPosterJob(store, resolvedAssetVersionId, stableCode)
      : null;
    return jsonOk(
      {
        finalized: true,
        assetVersionId: resolvedAssetVersionId,
        immutableKey: storedKey,
        validation: validationSummary,
        posterRes,
      },
      requestId,
      202,
    );
  }

  // A78 GET /admin/rooms & A79 GET /admin/tours
  if (method === "GET" && pathStr === "/admin/rooms") {
    return jsonOk({ items: store.state.roomRevisions, placements: store.state.placements, waypoints: store.state.waypoints }, requestId);
  }
  if (method === "GET" && pathStr === "/admin/tours") {
    return jsonOk({ items: store.state.tours }, requestId);
  }

  // A80 GET /admin/releases, A39/A40/A41 Release Publish & Withdraw
  if (method === "GET" && pathStr === "/admin/releases") {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN", "REVIEWER", "PUBLISHER"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    return jsonOk({ items: store.state.releases.filter((r) => r.exhibitionId === defaultExhId) }, requestId);
  }
  if (method === "POST" && pathStr === "/admin/releases") {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN", "PUBLISHER"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const nextNo = Math.max(0, ...store.state.releases.map((r) => r.releaseNo)) + 1;
    const relId = randomUUID();
    const approvedArtIds = store.state.artifactRevisions
      .filter((r) => r.status === "APPROVED")
      .map((r) => r.id);
    const approvedRoomIds = store.state.roomRevisions
      .filter((r) => r.status === "APPROVED")
      .map((r) => r.id);
    const approvedTourIds = store.state.tours
      .filter((t) => t.status === "APPROVED")
      .map((t) => t.id);
    const newRel = {
      id: relId,
      exhibitionId: defaultExhId,
      releaseNo: nextNo,
      state: "READY" as const,
      manifestHash: sha256Hex(`rel_${nextNo}_${Date.now()}`),
      publishedAt: null,
      replacedAt: null,
      withdrawnAt: null,
      artifactRevisionIds: approvedArtIds,
      roomRevisionIds: approvedRoomIds,
      tourRevisionIds: approvedTourIds,
      knowledgeGenerationId: store.state.releases[0]?.knowledgeGenerationId ?? null,
    };
    await store.mutate((draft) => {
      draft.releases.push(newRel);
    });
    return jsonOk(newRel, requestId, 201);
  }
  if (method === "POST" && segments[1] === "releases" && segments[3] === "publish" && segments.length === 4) {
    const rel = store.state.releases.find((r) => r.id === segments[2]);
    if (!rel) return jsonErr("NOT_FOUND", "Không tìm thấy Release", requestId);
    const auth = authorizeStaffForExhibition(ctx, rel.exhibitionId, ["ADMIN", "PUBLISHER"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const nowIso = new Date().toISOString();
    await store.mutate((draft) => {
      for (const r of draft.releases) {
        if (r.exhibitionId === rel.exhibitionId && r.state === "PUBLISHED" && r.id !== rel.id) {
          r.state = "REPLACED";
          r.replacedAt = nowIso;
        }
      }
      const target = draft.releases.find((r) => r.id === rel.id)!;
      target.state = "PUBLISHED";
      target.publishedAt = nowIso;
      const exh = draft.exhibitions.find((e) => e.id === rel.exhibitionId);
      if (exh) {
        exh.activeReleaseId = target.id;
        exh.contentEpoch += 1;
      }
    });
    return jsonOk({ id: rel.id, state: "PUBLISHED" }, requestId);
  }
  if (method === "POST" && segments[1] === "releases" && segments[3] === "withdraw" && segments.length === 4) {
    const rel = store.state.releases.find((r) => r.id === segments[2]);
    if (!rel) return jsonErr("NOT_FOUND", "Không tìm thấy Release", requestId);
    const auth = authorizeStaffForExhibition(ctx, rel.exhibitionId, ["ADMIN", "PUBLISHER"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    await store.mutate((draft) => {
      const target = draft.releases.find((r) => r.id === rel.id)!;
      target.state = "WITHDRAWN";
      target.withdrawnAt = new Date().toISOString();
      const exh = draft.exhibitions.find((e) => e.id === rel.exhibitionId);
      if (exh && exh.activeReleaseId === rel.id) {
        exh.contentEpoch += 1;
      }
    });
    return jsonOk({ id: rel.id, state: "WITHDRAWN" }, requestId);
  }

  // A49 POST /admin/knowledge-generations
  if (method === "POST" && pathStr === "/admin/knowledge-generations") {
    const genId = store.state.releases[0]?.knowledgeGenerationId ?? "gen_01";
    const indexedCount = await processKnowledgeIndexJob(store, genId);
    return jsonOk({ generationId: genId, indexedCount }, requestId, 202);
  }

  // A50 GET /admin/jobs & A51 POST /admin/jobs/{id}/retry & A53 GET /admin/operations & A82 GET /admin/budgets
  if (method === "GET" && pathStr === "/admin/jobs") {
    return jsonOk({ items: store.state.jobs }, requestId);
  }
  if (method === "POST" && segments[1] === "jobs" && segments[3] === "retry") {
    const job = store.state.jobs.find((j) => j.id === segments[2]);
    if (!job) return jsonErr("NOT_FOUND", "Không tìm thấy Job", requestId);
    await store.mutate((draft) => {
      const j = draft.jobs.find((x) => x.id === job.id)!;
      j.state = "QUEUED";
      j.attempt += 1;
    });
    return jsonOk({ id: job.id, state: "QUEUED" }, requestId);
  }
  if (method === "GET" && (pathStr === "/admin/operations" || pathStr === "/admin/budgets")) {
    return jsonOk(
      {
        budgets: store.state.budgetPeriods,
        ledgers: store.state.budgetLedgers,
        jobsCount: store.state.jobs.length,
        deletionJournals: store.state.deletionJournals,
      },
      requestId,
    );
  }

  // A52 GET /admin/audit
  if (method === "GET" && pathStr === "/admin/audit") {
    return jsonOk({ items: store.state.auditEvents, reviews: store.state.reviews }, requestId);
  }

  // A54 POST /admin/staff/invitations & A81 GET /admin/staff
  if (method === "GET" && pathStr === "/admin/staff") {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const items = store.state.staffUsers.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      twoFactorEnabled: u.twoFactorEnabled,
      disabledAt: u.disabledAt,
      roles: store.state.roleAssignments.filter((ra) => ra.userId === u.id && ra.active),
    }));
    return jsonOk({ items }, requestId);
  }
  if (method === "POST" && pathStr === "/admin/staff/invitations") {
    const auth = authorizeStaffForExhibition(ctx, defaultExhId, ["ADMIN"], true);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const raw = await parseJsonSafely(req);
    const parsed = StaffInviteCreateSchema.safeParse(raw);
    if (!parsed.success) return jsonErr("VALIDATION_ERROR", "Thông tin lời mời không hợp lệ", requestId);
    const inviteToken = generateOpaqueToken("inv");
    const inviteId = randomUUID();
    await store.mutate((draft) => {
      draft.staffInvitations.push({
        id: inviteId,
        tokenHash: sha256Hex(inviteToken),
        email: parsed.data.email,
        exhibitionId: parsed.data.exhibitionId,
        role: parsed.data.role,
        expiresAt: new Date(Date.now() + parsed.data.expiresInHours * 3600_000).toISOString(),
        usedAt: null,
      });
    });
    return jsonOk({ inviteId, inviteToken }, requestId, 201);
  }

  // A56 GET /admin/feedback & A57 PATCH /admin/feedback/{id}
  if (method === "GET" && pathStr === "/admin/feedback") {
    return jsonOk({ items: store.state.feedbacks }, requestId);
  }
  if (method === "PATCH" && segments[1] === "feedback" && segments.length === 3) {
    const fb = store.state.feedbacks.find((f) => f.id === segments[2]);
    if (!fb) return jsonErr("NOT_FOUND", "Không tìm thấy ticket phản hồi", requestId);
    const raw = (await parseJsonSafely(req)) as { state?: "TRIAGED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED"; fixRevisionId?: string } | null;
    await store.mutate((draft) => {
      const target = draft.feedbacks.find((f) => f.id === fb.id)!;
      if (raw?.state) target.state = raw.state;
      if (raw?.fixRevisionId) target.fixRevisionId = raw.fixRevisionId;
      if (raw?.state === "RESOLVED" || raw?.state === "CLOSED") {
        target.resolvedAt = new Date().toISOString();
      }
    });
    return jsonOk({ id: fb.id, state: raw?.state ?? fb.state }, requestId);
  }

  // A83–A85 Audio, Quizzes, Translations
  if (method === "GET" && pathStr === "/admin/audio-revisions") {
    return jsonOk({ items: store.state.audios, scripts: store.state.scripts }, requestId);
  }
  if (method === "GET" && pathStr === "/admin/quiz-revisions") {
    return jsonOk({ items: store.state.quizzes }, requestId);
  }
  if (method === "GET" && pathStr === "/admin/translations") {
    const items = store.state.translations.map((tr) => {
      const baseRev = store.state.artifactRevisions.find((r) => r.id === tr.baseRevisionId);
      const stale = baseRev ? isTranslationStale(tr.baseContentHash, baseRev.contentHash) : false;
      return { ...tr, stale };
    });
    return jsonOk({ items }, requestId);
  }

  // A68 GET /admin/analytics
  if (method === "GET" && pathStr === "/admin/analytics") {
    const counts: Record<string, number> = {};
    for (const ev of store.state.analyticsEvents) {
      counts[ev.event] = (counts[ev.event] ?? 0) + 1;
    }
    return jsonOk(
      {
        totalEvents: store.state.analyticsEvents.length,
        byEvent: counts,
        note: "Chỉ tổng hợp allowlist event ẩn danh, không lưu raw AI chat.",
      },
      requestId,
    );
  }

  // A69 GET /admin/exhibitions
  if (method === "GET" && pathStr === "/admin/exhibitions") {
    return jsonOk({ items: store.state.exhibitions }, requestId);
  }

  return null;
}
