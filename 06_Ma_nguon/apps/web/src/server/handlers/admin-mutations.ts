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
    const raw = (await parseJsonSafely(req)) as {
      title?: string;
      summary?: string;
      body?: string;
      status?: "DRAFT" | "IN_REVIEW" | "APPROVED";
      baseContentHash?: string;
      expectedVersion?: number;
    } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== tr.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột expectedVersion bản dịch", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.translations.find((t) => t.id === tr.id)!;
      if (raw?.title !== undefined) target.title = raw.title;
      if (raw?.summary !== undefined) target.summary = raw.summary;
      if (raw?.body !== undefined) target.body = raw.body;
      if (raw?.status) target.status = raw.status;
      if (raw?.baseContentHash) target.baseContentHash = raw.baseContentHash;
      target.rowVersion += 1;
    });
    return jsonOk({ id: tr.id, updated: true }, requestId);
  }

  // A65, A66, A70–A72, A86–A92 real persisted CRUD endpoints
  if (method === "PATCH" && segments[1] === "source-revisions" && segments[2]) {
    const src = store.state.sources.find((s) => s.id === segments[2]);
    if (!src) return jsonErr("NOT_FOUND", "Không tìm thấy SourceRevision", requestId);
    const raw = (await parseJsonSafely(req)) as {
      title?: string;
      ownerOrg?: string;
      approvedText?: string;
      status?: "DRAFT" | "IN_REVIEW" | "APPROVED";
    } | null;
    await store.mutate((draft) => {
      const target = draft.sources.find((s) => s.id === src.id)!;
      if (raw?.title) target.title = raw.title;
      if (raw?.ownerOrg) target.ownerOrg = raw.ownerOrg;
      if (raw?.approvedText) {
        target.approvedText = raw.approvedText;
        target.contentHash = sha256Hex(raw.approvedText);
      }
      if (raw?.status) target.status = raw.status;
    });
    return jsonOk({ id: src.id, updated: true }, requestId);
  }

  if (method === "PATCH" && segments[1] === "rights" && segments[2]) {
    const rec = store.state.rights.find((r) => r.id === segments[2]);
    if (!rec) return jsonErr("NOT_FOUND", "Không tìm thấy hồ sơ bản quyền", requestId);
    const raw = (await parseJsonSafely(req)) as {
      evidenceKey?: string;
      reviewDueAt?: string | null;
      displayAllowed?: boolean;
      sendToProviderAllowed?: boolean;
      status?: "DRAFT" | "APPROVED" | "CHANGES_REQUESTED";
    } | null;
    await store.mutate((draft) => {
      const target = draft.rights.find((r) => r.id === rec.id)!;
      if (raw?.evidenceKey) target.evidenceKey = raw.evidenceKey;
      if (raw?.reviewDueAt !== undefined) target.reviewDueAt = raw.reviewDueAt;
      if (raw?.status) target.status = raw.status;
      if (typeof raw?.displayAllowed === "boolean") {
        const g = target.grants.find((x) => x.purpose === "display");
        if (g) g.allowed = raw.displayAllowed;
      }
      if (typeof raw?.sendToProviderAllowed === "boolean") {
        const g = target.grants.find((x) => x.purpose === "sendToProvider");
        if (g) g.allowed = raw.sendToProviderAllowed;
      }
      target.rowVersion += 1;
    });
    return jsonOk({ id: rec.id, updated: true }, requestId);
  }

  if (method === "POST" && pathStr === "/admin/exhibitions") {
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

  if (method === "PATCH" && segments[1] === "exhibitions" && segments[2] && segments.length === 3) {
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

  if (method === "POST" && segments[1] === "exhibitions" && segments[3] === "rooms") {
    const exh = store.state.exhibitions.find((e) => e.id === segments[2]);
    if (!exh) return jsonErr("NOT_FOUND", "Không tìm thấy triển lãm", requestId);
    const auth = authorizeStaffForExhibition(ctx, exh.id, ["ADMIN", "EDITOR"]);
    if (!auth.ok) return jsonErr(auth.code, auth.message, requestId);
    const raw = (await parseJsonSafely(req)) as { stableCode?: string; title?: string; description?: string } | null;
    if (!raw?.title || !raw?.stableCode) {
      return jsonErr("VALIDATION_ERROR", "Thiếu stableCode hoặc title phòng", requestId);
    }
    const roomId = randomUUID();
    const roomRevisionId = randomUUID();
    await store.mutate((draft) => {
      draft.rooms.push({ id: roomId, exhibitionId: exh.id, stableCode: raw.stableCode! });
      draft.roomRevisions.push({
        id: roomRevisionId,
        roomId,
        revisionNo: 1,
        locale: "vi",
        title: raw.title!,
        description: raw.description ?? "",
        bounds: { min: [-10, 0, -10], max: [10, 5, 10] },
        status: "DRAFT",
        contentHash: computeCanonicalHash({ title: raw.title, description: raw.description ?? "" }),
        rowVersion: 1,
      });
    });
    return jsonOk({ roomId, roomRevisionId, stableCode: raw.stableCode }, requestId, 201);
  }

  if (method === "PATCH" && (segments[1] === "room-revisions" || segments[1] === "rooms") && segments[2]) {
    const roomRev = store.state.roomRevisions.find(
      (r) => r.id === segments[2] || r.roomId === segments[2],
    );
    if (!roomRev) return jsonErr("NOT_FOUND", "Không tìm thấy RoomRevision", requestId);
    const raw = (await parseJsonSafely(req)) as {
      title?: string;
      description?: string;
      expectedVersion?: number;
      placementId?: string;
      position?: [number, number, number];
    } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== roomRev.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản RoomRevision", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.roomRevisions.find((r) => r.id === roomRev.id)!;
      if (raw?.title !== undefined) target.title = raw.title;
      if (raw?.description !== undefined) target.description = raw.description;
      if (raw?.placementId && Array.isArray(raw.position) && raw.position.length === 3) {
        const p = draft.placements.find((pl) => pl.id === raw.placementId);
        if (p) p.transform.position = raw.position;
      }
      target.contentHash = computeCanonicalHash({ title: target.title, description: target.description });
      target.rowVersion += 1;
    });
    return jsonOk({ id: roomRev.id, updated: true }, requestId);
  }

  if (method === "PATCH" && segments[1] === "hotspot-revisions" && segments[2]) {
    const hsSet = store.state.hotspotSets.find((h) => h.id === segments[2]);
    if (!hsSet) return jsonErr("NOT_FOUND", "Không tìm thấy HotspotSet", requestId);
    const raw = (await parseJsonSafely(req)) as {
      expectedVersion?: number;
      hotspotId?: string;
      titleVi?: string;
      textVi?: string;
      localPosition?: [number, number, number];
    } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== hsSet.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản HotspotSet", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.hotspotSets.find((h) => h.id === hsSet.id)!;
      if (raw?.hotspotId) {
        const hs = target.hotspots.find((x) => x.id === raw.hotspotId);
        if (hs) {
          if (raw.titleVi) hs.labels.vi.title = raw.titleVi;
          if (raw.textVi) hs.labels.vi.text = raw.textVi;
          if (Array.isArray(raw.localPosition) && raw.localPosition.length === 3) {
            hs.localPosition = raw.localPosition;
          }
        }
      }
      target.contentHash = computeCanonicalHash(target.hotspots);
      target.rowVersion += 1;
    });
    return jsonOk({ id: hsSet.id, updated: true }, requestId);
  }

  if (method === "POST" && pathStr === "/admin/tours") {
    const raw = (await parseJsonSafely(req)) as {
      title?: string;
      slug?: string;
      learningObjective?: string;
      estimatedDurationSeconds?: number;
      artifactRevisionId?: string;
    } | null;
    if (!raw?.title || !raw?.slug) {
      return jsonErr("VALIDATION_ERROR", "Thiếu title hoặc slug tuyến tham quan", requestId);
    }
    const tourId = randomUUID();
    const tourRevisionId = randomUUID();
    const firstArtId = raw.artifactRevisionId || store.state.artifactRevisions[0]?.id || "";
    const newTour = {
      id: tourRevisionId,
      tourId,
      exhibitionId: defaultExhId,
      slug: raw.slug,
      revisionNo: 1,
      locale: "vi" as const,
      title: raw.title,
      learningObjective: raw.learningObjective ?? "Khám phá hiện vật tiêu biểu",
      estimatedDurationSeconds: Number(raw.estimatedDurationSeconds ?? 420),
      contentHash: computeCanonicalHash({ title: raw.title, slug: raw.slug }),
      status: "DRAFT" as const,
      rowVersion: 1,
      steps: firstArtId
        ? [
            {
              stepNo: 1,
              artifactRevisionId: firstArtId,
              cameraPresetId: null,
              scriptRevisionId: store.state.scripts[0]?.id ?? null,
              narrationSummary: raw.learningObjective ?? raw.title,
            },
          ]
        : [],
    };
    await store.mutate((draft) => {
      draft.tours.push(newTour);
    });
    return jsonOk(newTour, requestId, 201);
  }

  if (method === "PATCH" && segments[1] === "tour-revisions" && segments[2]) {
    const tour = store.state.tours.find((t) => t.id === segments[2]);
    if (!tour) return jsonErr("NOT_FOUND", "Không tìm thấy TourRevision", requestId);
    const raw = (await parseJsonSafely(req)) as {
      title?: string;
      learningObjective?: string;
      estimatedDurationSeconds?: number;
      expectedVersion?: number;
    } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== tour.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản TourRevision", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.tours.find((t) => t.id === tour.id)!;
      if (raw?.title !== undefined) target.title = raw.title;
      if (raw?.learningObjective !== undefined) target.learningObjective = raw.learningObjective;
      if (typeof raw?.estimatedDurationSeconds === "number") {
        target.estimatedDurationSeconds = raw.estimatedDurationSeconds;
      }
      target.contentHash = computeCanonicalHash({ title: target.title, steps: target.steps });
      target.rowVersion += 1;
    });
    return jsonOk({ id: tour.id, updated: true }, requestId);
  }

  if (method === "POST" && pathStr === "/admin/audio-revisions") {
    const raw = (await parseJsonSafely(req)) as {
      text?: string;
      locale?: "vi" | "en";
      assetVersionId?: string;
      voiceRightsId?: string;
    } | null;
    if (!raw?.text) return jsonErr("VALIDATION_ERROR", "Thiếu nội dung kịch bản thuyết minh", requestId);
    const scriptId = randomUUID();
    const audioId = randomUUID();
    const locale = raw.locale === "en" ? "en" : "vi";
    await store.mutate((draft) => {
      draft.scripts.push({
        id: scriptId,
        locale,
        text: raw.text!,
        sourceRefs: [store.state.sources[0]?.id ?? "src_01"],
        status: "DRAFT",
      });
      draft.audios.push({
        id: audioId,
        scriptRevisionId: scriptId,
        assetVersionId: raw.assetVersionId ?? store.state.assetVersions[0]?.id ?? "av_01",
        voiceRightsId: raw.voiceRightsId ?? store.state.rights[0]?.id ?? "rights_01",
        locale,
        status: "DRAFT",
        rowVersion: 1,
      });
    });
    return jsonOk({ id: audioId, scriptRevisionId: scriptId }, requestId, 201);
  }

  if (method === "PATCH" && segments[1] === "audio-revisions" && segments[2]) {
    const audio = store.state.audios.find((a) => a.id === segments[2]);
    if (!audio) return jsonErr("NOT_FOUND", "Không tìm thấy AudioRevision", requestId);
    const raw = (await parseJsonSafely(req)) as {
      text?: string;
      status?: "DRAFT" | "IN_REVIEW" | "APPROVED";
      expectedVersion?: number;
    } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== audio.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản AudioRevision", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.audios.find((a) => a.id === audio.id)!;
      if (raw?.status) target.status = raw.status;
      if (raw?.text) {
        const sc = draft.scripts.find((s) => s.id === target.scriptRevisionId);
        if (sc) sc.text = raw.text;
      }
      target.rowVersion += 1;
    });
    return jsonOk({ id: audio.id, updated: true }, requestId);
  }

  if (method === "POST" && pathStr === "/admin/quiz-revisions") {
    const raw = (await parseJsonSafely(req)) as {
      title?: string;
      tourId?: string;
      prompt?: string;
      correctOption?: string;
      wrongOption?: string;
      explanation?: string;
    } | null;
    if (!raw?.title) return jsonErr("VALIDATION_ERROR", "Thiếu tiêu đề bộ Quiz", requestId);
    const id = randomUUID();
    const questions = raw.prompt
      ? [
          {
            id: `q_${randomUUID().slice(0, 8)}`,
            prompt: raw.prompt,
            questionType: "SINGLE" as const,
            scoringMode: "EXACT_SET" as const,
            explanation: raw.explanation ?? "Theo tư liệu triển lãm đã duyệt.",
            sourceRefs: [store.state.sources[0]?.id ?? "src_01"],
            options: [
              { id: "opt_a", text: raw.correctOption ?? "Đáp án đúng", isCorrect: true },
              { id: "opt_b", text: raw.wrongOption ?? "Phương án nhiễu", isCorrect: false },
            ],
          },
        ]
      : [];
    const quiz = {
      id,
      exhibitionId: defaultExhId,
      tourId: raw.tourId ?? store.state.tours[0]?.tourId ?? "tour_01",
      locale: "vi" as const,
      title: raw.title,
      contentHash: computeCanonicalHash({ title: raw.title, questions }),
      status: "DRAFT" as const,
      rowVersion: 1,
      questions,
    };
    await store.mutate((draft) => {
      draft.quizzes.push(quiz);
    });
    return jsonOk(quiz, requestId, 201);
  }

  if (method === "PATCH" && segments[1] === "quiz-revisions" && segments[2]) {
    const quiz = store.state.quizzes.find((q) => q.id === segments[2]);
    if (!quiz) return jsonErr("NOT_FOUND", "Không tìm thấy QuizRevision", requestId);
    const raw = (await parseJsonSafely(req)) as {
      title?: string;
      status?: "DRAFT" | "IN_REVIEW" | "APPROVED";
      expectedVersion?: number;
    } | null;
    if (typeof raw?.expectedVersion === "number" && raw.expectedVersion !== quiz.rowVersion) {
      return jsonErr("VERSION_CONFLICT", "Xung đột phiên bản QuizRevision", requestId);
    }
    await store.mutate((draft) => {
      const target = draft.quizzes.find((q) => q.id === quiz.id)!;
      if (raw?.title) target.title = raw.title;
      if (raw?.status) target.status = raw.status;
      target.contentHash = computeCanonicalHash({ title: target.title, questions: target.questions });
      target.rowVersion += 1;
    });
    return jsonOk({ id: quiz.id, updated: true }, requestId);
  }

  return null;
}
