import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { signAssetAccessToken } from "@bt3d/asset-tools";
import {
  AICreateRequestSchema,
  AnalyticsEventCreateSchema,
  ArtifactFilterQuerySchema,
  AssetAccessRequestSchema,
  FeedbackCreateSchema,
  PrivacyDeleteSchema,
  QuizAttemptCreateSchema,
  VisitorSessionCreateSchema,
  decodeCursor,
  encodeCursor,
} from "@bt3d/contracts";
import type { MuseumStore } from "@bt3d/db";
import {
  RATE_LIMIT_WINDOWS,
  canShowMetricDimensions,
  createFeedbackReceipt,
  formatHistoricalPeriod,
  gradeQuizSubmission,
  isReleaseAccessible,
  sha256Hex,
  verifyFeedbackReceipt,
} from "@bt3d/domain";
import {
  checkAiQueueAdmission,
  processAiRequestJob,
  processPrivacyDeleteJob,
} from "@bt3d/worker";
import { jsonErr, jsonOk, parseJsonSafely } from "../http.js";
import {
  VISITOR_COOKIE_NAME,
  VISITOR_CSRF_COOKIE,
  issueVisitorSession,
  resolveVisitorSession,
  validateVisitorCsrf,
} from "../visitor-auth.js";

const SIGNING_SECRET = process.env.ASSET_SIGNING_SECRET ?? "bt3d-dev-signing-secret";

export async function handlePublicRoutes(
  method: string,
  segments: string[],
  req: Request,
  store: MuseumStore,
  requestId: string,
): Promise<NextResponse | null> {
  const url = new URL(req.url);
  const pathStr = "/" + segments.join("/");

  // A01 GET /exhibitions
  if (method === "GET" && pathStr === "/exhibitions") {
    const locale = url.searchParams.get("locale") === "en" ? "en" : "vi";
    const pageSize = Math.min(24, Math.max(1, Number(url.searchParams.get("pageSize") ?? "24")));
    const cursorRaw = url.searchParams.get("cursor");
    if (cursorRaw && !decodeCursor(cursorRaw)) {
      return jsonErr("BAD_REQUEST", "Cursor phân trang không hợp lệ", requestId);
    }
    const items = store.state.exhibitions
      .filter((e) => Boolean(e.activeReleaseId))
      .slice(0, pageSize)
      .map((e) => ({
        id: e.id,
        slug: e.slug,
        title: locale === "en" ? e.titleEn : e.title,
        description: locale === "en" ? e.descriptionEn : e.description,
        operatorName: e.operatorName,
        activeReleaseId: e.activeReleaseId,
        contentEpoch: e.contentEpoch,
        zoneCount: store.state.rooms.filter((r) => r.exhibitionId === e.id).length,
        artifactCount: store.state.artifacts.filter((a) => a.exhibitionId === e.id && !a.archivedAt)
          .length,
      }));
    return jsonOk({ items, nextCursor: null }, requestId);
  }

  // A02 GET /exhibitions/{idOrSlug}
  if (method === "GET" && segments[0] === "exhibitions" && segments.length === 2) {
    const idOrSlug = segments[1]!;
    const locale = url.searchParams.get("locale") === "en" ? "en" : "vi";
    const exh = store.state.exhibitions.find((e) => e.id === idOrSlug || e.slug === idOrSlug);
    if (!exh || !exh.activeReleaseId) {
      return jsonErr("NOT_FOUND", "Không tìm thấy triển lãm đang công bố", requestId);
    }
    const release = store.state.releases.find((r) => r.id === exh.activeReleaseId);
    if (!release) {
      return jsonErr("NOT_FOUND", "Release hiện hành không tồn tại", requestId);
    }
    const rooms = store.state.roomRevisions
      .filter((rr) => release.roomRevisionIds.includes(rr.id))
      .map((rr) => {
        const room = store.state.rooms.find((r) => r.id === rr.roomId)!;
        return {
          id: rr.id,
          roomId: room.id,
          stableCode: room.stableCode,
          title: rr.title,
          description: rr.description,
          bounds: rr.bounds,
        };
      });
    const tour = store.state.tours.find((t) => release.tourRevisionIds.includes(t.id));
    return jsonOk(
      {
        exhibition: {
          id: exh.id,
          slug: exh.slug,
          title: locale === "en" ? exh.titleEn : exh.title,
          description: locale === "en" ? exh.descriptionEn : exh.description,
          operatorName: exh.operatorName,
          contentEpoch: exh.contentEpoch,
        },
        activeRelease: {
          id: release.id,
          releaseNo: release.releaseNo,
          state: release.state,
          publishedAt: release.publishedAt,
          manifestHash: release.manifestHash,
        },
        rooms,
        tourSummary: tour
          ? {
              id: tour.id,
              slug: tour.slug,
              title: tour.title,
              stepCount: tour.steps.length,
              estimatedDurationSeconds: tour.estimatedDurationSeconds,
            }
          : null,
      },
      requestId,
    );
  }

  // A03 GET /artifacts
  if (method === "GET" && pathStr === "/artifacts") {
    const qParsed = ArtifactFilterQuerySchema.safeParse({
      releaseId: url.searchParams.get("releaseId") ?? undefined,
      locale: url.searchParams.get("locale") ?? "vi",
      q: url.searchParams.get("q") ?? undefined,
      room: url.searchParams.get("room") ?? undefined,
      material: url.searchParams.get("material") ?? undefined,
      period: url.searchParams.get("period") ?? undefined,
      fidelity: url.searchParams.get("fidelity") ?? undefined,
      cursor: url.searchParams.get("cursor") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? 24,
    });
    if (!qParsed.success) {
      return jsonErr("VALIDATION_ERROR", "Tham số tìm kiếm hiện vật không hợp lệ", requestId, {
        fieldErrors: qParsed.error.issues.map((i) => ({
          field: i.path.join("."),
          reason: i.message,
        })),
      });
    }
    const { releaseId, locale, q, room, material, fidelity, cursor, pageSize } = qParsed.data;
    const effectiveReleaseId = releaseId ?? store.state.exhibitions[0]?.activeReleaseId ?? "";
    const rel = store.state.releases.find((r) => r.id === effectiveReleaseId);
    if (!rel) {
      return jsonErr("NOT_FOUND", "Release không tồn tại", requestId);
    }
    const access = isReleaseAccessible(rel.state, rel.replacedAt ? new Date(rel.replacedAt) : null);
    if (!access.accessible) {
      return jsonErr(access.errorCode ?? "CONTENT_WITHDRAWN", "Release không còn hiệu lực", requestId);
    }

    let startIndex = 0;
    if (cursor) {
      const dec = decodeCursor(cursor);
      if (!dec || (dec.releaseId && dec.releaseId !== rel.id)) {
        return jsonErr("BAD_REQUEST", "Cursor phân trang không hợp lệ", requestId);
      }
      startIndex = Number(dec.sortKey) || 0;
    }

    const matched = store.searchPublishedArtifacts({
      releaseId: rel.id,
      q,
      roomCode: room,
      material,
      fidelity,
    });

    const slice = matched.slice(startIndex, startIndex + pageSize);
    const items = slice.map(({ rev, artifact }) => {
      const enTr =
        locale === "en"
          ? store.state.translations.find(
              (t) =>
                t.subjectKind === "ARTIFACT" &&
                t.subjectId === artifact.id &&
                t.targetLocale === "en" &&
                t.status === "APPROVED",
            )
          : undefined;
      const plc = store.state.placements.find((p) => p.artifactRevisionId === rev.id);
      const av = plc?.assetVersionId
        ? store.state.assetVersions.find((a) => a.id === plc.assetVersionId)
        : undefined;
      return {
        id: artifact.id,
        revisionId: rev.id,
        stableCode: artifact.stableCode,
        slug: artifact.slug,
        zoneCode: artifact.zoneCode,
        title: enTr ? enTr.title : rev.title,
        summary: enTr ? enTr.summary : rev.summary,
        periodFormatted: formatHistoricalPeriod(rev),
        fidelityType: rev.fidelityType,
        materials: rev.materialCodes,
        has3D: av?.kind === "MODEL_3D",
        assetVersionId: av?.id ?? null,
        posterUrl: av
          ? `/api/v1/assets/file?token=${encodeURIComponent(
              signAssetAccessToken({
                assetVersionId: av.id,
                releaseId: rel.id,
                rendition: "POSTER",
                secret: SIGNING_SECRET,
              }).token,
            )}`
          : null,
      };
    });

    const nextCursor =
      startIndex + pageSize < matched.length
        ? encodeCursor({
            sortKey: String(startIndex + pageSize),
            id: items[items.length - 1]?.id ?? "end",
            releaseId: rel.id,
          })
        : null;

    return jsonOk({ items, total: matched.length, nextCursor, releaseId: rel.id }, requestId);
  }

  // A04 GET /artifacts/{idOrSlug}
  if (method === "GET" && segments[0] === "artifacts" && segments.length === 2) {
    const idOrSlug = segments[1]!;
    const locale = url.searchParams.get("locale") === "en" ? "en" : "vi";
    const releaseId =
      url.searchParams.get("releaseId") ?? store.state.exhibitions[0]?.activeReleaseId ?? "";
    const rel = store.state.releases.find((r) => r.id === releaseId);
    if (!rel) return jsonErr("NOT_FOUND", "Release không tồn tại", requestId);
    const access = isReleaseAccessible(rel.state, rel.replacedAt ? new Date(rel.replacedAt) : null);
    if (!access.accessible) {
      return jsonErr(access.errorCode ?? "CONTENT_WITHDRAWN", "Nội dung đã ngừng công bố", requestId);
    }

    const artifact = store.state.artifacts.find(
      (a) => (a.id === idOrSlug || a.slug === idOrSlug) && !a.archivedAt,
    );
    if (!artifact) return jsonErr("NOT_FOUND", "Không tìm thấy hiện vật", requestId);

    const rev = store.state.artifactRevisions.find(
      (r) => r.artifactId === artifact.id && rel.artifactRevisionIds.includes(r.id),
    );
    if (!rev) return jsonErr("NOT_FOUND", "Hiện vật không nằm trong release hiện hành", requestId);

    const enTr =
      locale === "en"
        ? store.state.translations.find(
            (t) =>
              t.subjectKind === "ARTIFACT" &&
              t.subjectId === artifact.id &&
              t.targetLocale === "en" &&
              t.status === "APPROVED",
          )
        : undefined;

    const claims = store.state.claims
      .filter((c) => c.artifactRevisionId === rev.id)
      .map((c) => {
        const src = store.state.sources.find((s) => s.id === c.sourceRevisionId);
        return {
          ...c,
          sourceTitle: src?.title ?? "Tư liệu lưu trữ",
          ownerOrg: src?.ownerOrg ?? "",
        };
      });

    const plc = store.state.placements.find((p) => p.artifactRevisionId === rev.id);
    const av = plc?.assetVersionId
      ? store.state.assetVersions.find((a) => a.id === plc.assetVersionId)
      : undefined;
    const hsSet = av
      ? store.state.hotspotSets.find((s) => s.assetVersionId === av.id && s.status === "APPROVED")
      : undefined;

    return jsonOk(
      {
        artifact: {
          id: artifact.id,
          stableCode: artifact.stableCode,
          slug: artifact.slug,
          zoneCode: artifact.zoneCode,
        },
        revision: {
          ...rev,
          title: enTr ? enTr.title : rev.title,
          summary: enTr ? enTr.summary : rev.summary,
          body: enTr ? enTr.body : rev.body,
          fallbackLocale: locale === "en" && !enTr ? "vi" : null,
          periodFormatted: formatHistoricalPeriod(rev),
        },
        claims,
        asset: av
          ? {
              id: av.id,
              kind: av.kind,
              scaleStatus: av.scaleStatus,
              canMeasureMetric: canShowMetricDimensions(av.scaleStatus, rev.dimensionsVerified),
              renditions: av.renditions.map((r) => ({ level: r.level, bytes: r.bytes })),
              hotspots: (hsSet?.hotspots ?? []).map((h) => ({
                id: h.id,
                nodePath: h.nodePath,
                localPosition: h.localPosition,
                normal: h.normal,
                label: h.labels[locale] ?? h.labels.vi,
              })),
            }
          : null,
        releaseId: rel.id,
      },
      requestId,
    );
  }

  // A05 GET /releases/{id}/manifest
  if (method === "GET" && segments[0] === "releases" && segments[2] === "manifest" && segments.length === 3) {
    const releaseId = segments[1]!;
    const rel = store.state.releases.find((r) => r.id === releaseId);
    if (!rel) return jsonErr("NOT_FOUND", "Không tìm thấy release", requestId);
    const access = isReleaseAccessible(rel.state, rel.replacedAt ? new Date(rel.replacedAt) : null);
    if (!access.accessible) {
      return jsonErr(access.errorCode ?? "CONTENT_WITHDRAWN", "Release đã hết hạn hoặc bị thu hồi", requestId);
    }
    const exh = store.state.exhibitions.find((e) => e.id === rel.exhibitionId)!;
    const rooms = store.state.roomRevisions
      .filter((rr) => rel.roomRevisionIds.includes(rr.id))
      .map((rr) => {
        const room = store.state.rooms.find((r) => r.id === rr.roomId)!;
        const roomPlacements = store.state.placements
          .filter((p) => p.roomRevisionId === rr.id)
          .sort((a, b) => a.order - b.order)
          .map((p) => {
            const artRev = store.state.artifactRevisions.find((ar) => ar.id === p.artifactRevisionId)!;
            const art = store.state.artifacts.find((a) => a.id === artRev.artifactId)!;
            const av = p.assetVersionId
              ? store.state.assetVersions.find((a) => a.id === p.assetVersionId)
              : undefined;
            const preset = p.cameraPresetId
              ? store.state.cameraPresets.find((cp) => cp.id === p.cameraPresetId)
              : undefined;
            return {
              ...p,
              artifactId: art.id,
              stableCode: art.stableCode,
              slug: art.slug,
              title: artRev.title,
              fidelityType: artRev.fidelityType,
              assetKind: av?.kind ?? "IMAGE",
              scaleStatus: av?.scaleStatus ?? "ILLUSTRATIVE",
              cameraPreset: preset ?? null,
            };
          });
        const wps = store.state.waypoints
          .filter((w) => w.roomRevisionId === rr.id)
          .sort((a, b) => a.order - b.order);
        return {
          ...rr,
          stableCode: room.stableCode,
          placements: roomPlacements,
          waypoints: wps,
        };
      });

    return jsonOk(
      {
        releaseId: rel.id,
        releaseNo: rel.releaseNo,
        manifestHash: rel.manifestHash,
        contentEpoch: exh.contentEpoch,
        rooms,
      },
      requestId,
    );
  }

  // A06 GET /sources/{id}/citation
  if (method === "GET" && segments[0] === "sources" && segments[2] === "citation" && segments.length === 3) {
    const srcRevId = segments[1]!;
    const locatorId = url.searchParams.get("locatorId") ?? "loc_01";
    const src = store.state.sources.find((s) => s.id === srcRevId && s.status === "APPROVED");
    if (!src) return jsonErr("NOT_FOUND", "Không tìm thấy nguồn sử liệu đã duyệt", requestId);
    return jsonOk(
      {
        sourceRevisionId: src.id,
        title: src.title,
        ownerOrg: src.ownerOrg,
        canonicalUrl: src.canonicalUrl,
        locatorId,
        locatorLabel: src.locatorMap[locatorId] ?? "Đoạn trích dẫn chính thức",
        excerpt: src.approvedText,
      },
      requestId,
    );
  }

  // A07 POST /assets/{id}/access (POSTER public SSR/anon; LOW/HIGH/AUDIO signed URL <= 5 min; MASTER private)
  if (method === "POST" && segments[0] === "assets" && segments[2] === "access" && segments.length === 3) {
    const assetVersionId = segments[1]!;
    const raw = await parseJsonSafely(req);
    const parsed = AssetAccessRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "Yêu cầu cấp quyền tài sản không hợp lệ", requestId);
    }
    const av = store.state.assetVersions.find((a) => a.id === assetVersionId);
    if (!av) return jsonErr("NOT_FOUND", "Không tìm thấy AssetVersion", requestId);

    const rel = store.state.releases.find((r) => r.id === parsed.data.releaseId);
    if (!rel) return jsonErr("NOT_FOUND", "Release không hợp lệ", requestId);
    const relAccess = isReleaseAccessible(rel.state, rel.replacedAt ? new Date(rel.replacedAt) : null);
    if (!relAccess.accessible) {
      return jsonErr(relAccess.errorCode ?? "CONTENT_WITHDRAWN", "Release không còn quyền truy cập", requestId);
    }

    const rightsRec = store.state.rights.find((r) => r.id === av.rightsId);
    const displayGranted = rightsRec?.grants.some((g) => g.purpose === "display" && g.allowed);
    if (!rightsRec || rightsRec.status !== "APPROVED" || !displayGranted) {
      return jsonErr("CONTENT_WITHDRAWN", "Bản quyền hiển thị đã bị thu hồi", requestId);
    }

    const rendition = av.renditions.find((r) => r.level === parsed.data.rendition);
    if (!rendition) {
      return jsonErr("NOT_FOUND", `Không có rendition ${parsed.data.rendition}`, requestId);
    }

    const signed = signAssetAccessToken({
      assetVersionId: av.id,
      releaseId: rel.id,
      rendition: parsed.data.rendition,
      secret: SIGNING_SECRET,
      ttlSeconds: 300,
    });
    return jsonOk(
      {
        assetVersionId: av.id,
        rendition: parsed.data.rendition,
        bytes: rendition.bytes,
        hash: rendition.hash,
        signedUrl: `/api/v1/assets/file?token=${encodeURIComponent(signed.token)}`,
        expiresAt: signed.expiresAt,
      },
      requestId,
    );
  }

  // A08 GET /tours/{id}
  if (method === "GET" && segments[0] === "tours" && segments.length === 2) {
    const idOrSlug = segments[1]!;
    const tour = store.state.tours.find((t) => t.id === idOrSlug || t.slug === idOrSlug);
    if (!tour || tour.status !== "APPROVED") {
      return jsonErr("NOT_FOUND", "Không tìm thấy tour tham quan", requestId);
    }
    const steps = tour.steps.map((st) => {
      const artRev = store.state.artifactRevisions.find((r) => r.id === st.artifactRevisionId)!;
      const art = store.state.artifacts.find((a) => a.id === artRev.artifactId)!;
      const script = st.scriptRevisionId
        ? store.state.scripts.find((sc) => sc.id === st.scriptRevisionId)
        : undefined;
      const preset = st.cameraPresetId
        ? store.state.cameraPresets.find((cp) => cp.id === st.cameraPresetId)
        : undefined;
      return {
        ...st,
        artifactId: art.id,
        artifactSlug: art.slug,
        stableCode: art.stableCode,
        artifactTitle: artRev.title,
        fidelityType: artRev.fidelityType,
        scriptText: script?.text ?? st.narrationSummary,
        cameraPreset: preset ?? null,
      };
    });
    return jsonOk({ ...tour, steps }, requestId);
  }

  // A09 POST /visitor-sessions
  if (method === "POST" && pathStr === "/visitor-sessions") {
    const raw = (await parseJsonSafely(req)) ?? {};
    const parsed = VisitorSessionCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "noticeVersion không hợp lệ", requestId);
    }
    const { session, rawToken, csrfToken } = await issueVisitorSession(
      store,
      parsed.data.noticeVersion,
    );
    const res = jsonOk(
      {
        visitorSessionId: session.id,
        csrfToken,
        expiresAt: session.expiresAt,
        noticeVersion: session.noticeVersion,
      },
      requestId,
      201,
    );
    res.cookies.set(VISITOR_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 86400,
    });
    res.cookies.set(VISITOR_CSRF_COOKIE, csrfToken, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 86400,
    });
    return res;
  }

  // A10 POST /feedback
  if (method === "POST" && pathStr === "/feedback") {
    const session = resolveVisitorSession(req, store);
    if (!session) {
      return jsonErr("UNAUTHORIZED", "Vui lòng khởi tạo phiên khách trước khi gửi phản hồi", requestId);
    }
    if (!validateVisitorCsrf(req)) {
      return jsonErr("FORBIDDEN", "Thiếu hoặc sai X-CSRF-Token / Origin hợp lệ", requestId);
    }
    const rl = await store.incrementRateLimit(
      `feedback:${session.id}`,
      RATE_LIMIT_WINDOWS.SHORT_10M.windowSeconds,
      RATE_LIMIT_WINDOWS.SHORT_10M.maxCount,
    );
    if (!rl.allowed) {
      return jsonErr("RATE_LIMITED", "Gửi phản hồi quá nhanh, vui lòng thử lại sau", requestId, {
        retryAfterSeconds: rl.retryAfterSeconds,
      });
    }
    const raw = await parseJsonSafely(req);
    const parsed = FeedbackCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "Nội dung báo sai không hợp lệ", requestId, {
        fieldErrors: parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          reason: i.message,
        })),
      });
    }
    const { receiptToken, receiptHash } = createFeedbackReceipt();
    const feedbackId = `fb_${randomUUID().slice(0, 8)}`;
    await store.mutate((draft) => {
      draft.feedbacks.push({
        id: feedbackId,
        sessionId: session.id,
        receiptHash,
        exhibitionId: parsed.data.exhibitionId,
        context: parsed.data.context,
        category: parsed.data.category,
        severity: parsed.data.category === "SOURCE_ERROR" ? "S1" : "S2",
        text: parsed.data.text,
        consentEvidence: parsed.data.consentEvidence,
        selectedExcerpts: parsed.data.consentEvidence ? parsed.data.selectedExcerpts : [],
        state: "OPEN",
        assigneeId: null,
        fixRevisionId: null,
        resolvedAt: null,
        createdAt: new Date().toISOString(),
      });
    });
    return jsonOk({ feedbackId, receiptToken }, requestId, 202);
  }

  // A11 POST /privacy/session-delete
  if (method === "POST" && pathStr === "/privacy/session-delete") {
    const session = resolveVisitorSession(req, store);
    if (!session) return jsonErr("UNAUTHORIZED", "Phiên khách không hợp lệ hoặc đã xóa", requestId);
    if (!validateVisitorCsrf(req)) return jsonErr("FORBIDDEN", "Sai CSRF token", requestId);

    const raw = await parseJsonSafely(req);
    const parsed = PrivacyDeleteSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "Bắt buộc idempotencyKey và confirm=true", requestId);
    }

    await processPrivacyDeleteJob({
      store,
      visitorSessionId: session.id,
      tokenHash: session.tokenHash,
    });
    const res = jsonOk({ deleted: true, visitorSessionId: session.id }, requestId, 202);
    res.cookies.delete(VISITOR_COOKIE_NAME);
    res.cookies.delete(VISITOR_CSRF_COOKIE);
    return res;
  }

  // A12 GET /feedback/{id}
  if (method === "GET" && segments[0] === "feedback" && segments.length === 2) {
    const fbId = segments[1]!;
    const fb = store.state.feedbacks.find((f) => f.id === fbId);
    if (!fb) return jsonErr("NOT_FOUND", "Không tìm thấy phản hồi", requestId);
    const receiptHeader = req.headers.get("x-feedback-receipt");
    const session = resolveVisitorSession(req, store);
    const receiptValid = receiptHeader
      ? verifyFeedbackReceipt(receiptHeader, fb.receiptHash)
      : Boolean(session && fb.sessionId === session.id);

    if (!receiptValid) {
      return jsonErr("NOT_FOUND", "Không tìm thấy phản hồi hoặc sai mã biên nhận", requestId);
    }
    return jsonOk(
      {
        id: fb.id,
        category: fb.category,
        severity: fb.severity,
        state: fb.state,
        fixRevisionId: fb.fixRevisionId,
        resolvedAt: fb.resolvedAt,
        createdAt: fb.createdAt,
      },
      requestId,
    );
  }

  // A45 POST /ai/requests
  if (method === "POST" && pathStr === "/ai/requests") {
    const session = resolveVisitorSession(req, store);
    if (!session) return jsonErr("UNAUTHORIZED", "Cần phiên khách để hỏi trợ lý AI", requestId);
    if (!validateVisitorCsrf(req)) return jsonErr("FORBIDDEN", "Sai X-CSRF-Token hoặc Origin", requestId);

    const raw = await parseJsonSafely(req);
    const parsed = AICreateRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "Câu hỏi AI không hợp lệ", requestId, {
        fieldErrors: parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          reason: i.message,
        })),
      });
    }

    const payloadHash = sha256Hex(
      JSON.stringify({ q: parsed.data.question, c: parsed.data.context }),
    );
    const existing = store.state.aiRequests.find(
      (r) =>
        r.visitorSessionId === session.id &&
        r.idempotencyKey === parsed.data.idempotencyKey,
    );
    if (existing) {
      if (existing.payloadHash !== payloadHash) {
        return jsonErr("IDEMPOTENCY_MISMATCH", "Trùng Idempotency-Key nhưng khác nội dung câu hỏi", requestId);
      }
      return jsonOk(
        { requestId: existing.id, contextEcho: existing.context, state: existing.state },
        requestId,
        202,
      );
    }

    const rlShort = await store.incrementRateLimit(
      `ai_short:${session.id}`,
      RATE_LIMIT_WINDOWS.SHORT_10M.windowSeconds,
      RATE_LIMIT_WINDOWS.SHORT_10M.maxCount,
    );
    if (!rlShort.allowed) {
      return jsonErr("RATE_LIMITED", "Bạn đã vượt giới hạn 10 câu hỏi trong 10 phút", requestId, {
        retryAfterSeconds: rlShort.retryAfterSeconds,
      });
    }
    const rlDay = await store.incrementRateLimit(
      `ai_day:${session.id}`,
      RATE_LIMIT_WINDOWS.DAILY_24H.windowSeconds,
      RATE_LIMIT_WINDOWS.DAILY_24H.maxCount,
    );
    if (!rlDay.allowed) {
      return jsonErr("RATE_LIMITED", "Bạn đã vượt giới hạn 40 câu hỏi mỗi ngày", requestId, {
        retryAfterSeconds: rlDay.retryAfterSeconds,
      });
    }

    const admission = checkAiQueueAdmission(store, session.id);
    if (!admission.allowed) {
      return jsonErr("RATE_LIMITED", "Phiên đang có lượt hỏi AI xử lý hoặc hàng đợi đầy", requestId, {
        retryAfterSeconds: admission.retryAfterSeconds ?? 3,
      });
    }

    const aiReqId = `air_${randomUUID().slice(0, 10)}`;
    const exh = store.state.exhibitions.find((e) => e.slug === parsed.data.context.exhibitionSlug);
    await store.mutate((draft) => {
      draft.aiRequests.push({
        id: aiReqId,
        visitorSessionId: session.id,
        idempotencyKey: parsed.data.idempotencyKey,
        payloadHash,
        questionText: parsed.data.question,
        context: parsed.data.context,
        acceptedEpoch: exh?.contentEpoch ?? 1,
        state: "QUEUED",
        answerBlocks: [],
        citations: [],
        suggestedHotspotIds: [],
        refusalReason: null,
        nextActions: [],
        topCosineScore: null,
        events: [{ eventId: 1, state: "QUEUED", timestamp: new Date().toISOString() }],
        rowVersion: 1,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      });
    });

    // Execute worker job asynchronously / inline so SSE & GET see instant verified result
    await processAiRequestJob(store, aiReqId);
    const updated = store.state.aiRequests.find((r) => r.id === aiReqId)!;
    return jsonOk(
      { requestId: updated.id, contextEcho: updated.context, state: updated.state },
      requestId,
      202,
    );
  }

  // A46 GET /ai/requests/{id}
  if (method === "GET" && segments[0] === "ai" && segments[1] === "requests" && segments.length === 3) {
    const session = resolveVisitorSession(req, store);
    if (!session) return jsonErr("UNAUTHORIZED", "Yêu cầu phiên khách hợp lệ", requestId);
    const aiReq = store.state.aiRequests.find(
      (r) => r.id === segments[2] && r.visitorSessionId === session.id,
    );
    if (!aiReq) return jsonErr("NOT_FOUND", "Không tìm thấy yêu cầu AI", requestId);
    return jsonOk(
      {
        requestId: aiReq.id,
        state: aiReq.state,
        contextEcho: aiReq.context,
        answerBlocks: aiReq.answerBlocks,
        citations: aiReq.citations,
        suggestedHotspotIds: aiReq.suggestedHotspotIds,
        refusalReason: aiReq.refusalReason,
        nextActions: aiReq.nextActions,
        topCosineScore: aiReq.topCosineScore,
      },
      requestId,
    );
  }

  // A48 POST /ai/requests/{id}/cancel
  if (
    method === "POST" &&
    segments[0] === "ai" &&
    segments[1] === "requests" &&
    segments[3] === "cancel" &&
    segments.length === 4
  ) {
    const session = resolveVisitorSession(req, store);
    if (!session) return jsonErr("UNAUTHORIZED", "Yêu cầu phiên khách hợp lệ", requestId);
    if (!validateVisitorCsrf(req)) return jsonErr("FORBIDDEN", "Sai X-CSRF-Token", requestId);
    const aiReq = store.state.aiRequests.find(
      (r) => r.id === segments[2] && r.visitorSessionId === session.id,
    );
    if (!aiReq) return jsonErr("NOT_FOUND", "Không tìm thấy yêu cầu AI", requestId);
    await store.mutate((draft) => {
      const target = draft.aiRequests.find((r) => r.id === aiReq.id);
      if (target && target.state !== "COMPLETED" && target.state !== "REFUSED") {
        target.state = "CANCELLED";
        target.events.push({
          eventId: target.events.length + 1,
          state: "CANCELLED",
          timestamp: new Date().toISOString(),
        });
      }
    });
    return jsonOk({ requestId: aiReq.id, state: "CANCELLED" }, requestId);
  }

  // A61 GET /quizzes/{id} (never returns isCorrect answer keys!)
  if (method === "GET" && segments[0] === "quizzes" && segments.length === 2) {
    const quiz = store.state.quizzes.find((q) => q.id === segments[1] && q.status === "APPROVED");
    if (!quiz) return jsonErr("NOT_FOUND", "Không tìm thấy bài ôn tập", requestId);
    return jsonOk(
      {
        id: quiz.id,
        title: quiz.title,
        locale: quiz.locale,
        questions: quiz.questions.map((q) => ({
          id: q.id,
          prompt: q.prompt,
          questionType: q.questionType,
          scoringMode: q.scoringMode,
          options: q.options.map((o) => ({ id: o.id, text: o.text })),
        })),
      },
      requestId,
    );
  }

  // A62 POST /quizzes/{id}/attempts
  if (method === "POST" && segments[0] === "quizzes" && segments[2] === "attempts" && segments.length === 3) {
    const session = resolveVisitorSession(req, store);
    if (!session) return jsonErr("UNAUTHORIZED", "Cần phiên khách để nộp bài ôn tập", requestId);
    if (!validateVisitorCsrf(req)) return jsonErr("FORBIDDEN", "Sai X-CSRF-Token", requestId);
    const quiz = store.state.quizzes.find((q) => q.id === segments[1] && q.status === "APPROVED");
    if (!quiz) return jsonErr("NOT_FOUND", "Không tìm thấy bài ôn tập", requestId);

    const raw = await parseJsonSafely(req);
    const parsed = QuizAttemptCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonErr("VALIDATION_ERROR", "Dữ liệu nộp bài ôn tập không hợp lệ", requestId);
    }

    const graded = gradeQuizSubmission(
      quiz.questions.map((q) => ({
        id: q.id,
        questionType: q.questionType,
        scoringMode: q.scoringMode,
        correctOptionIds: q.options.filter((o) => o.isCorrect).map((o) => o.id),
      })),
      parsed.data.answers,
    );

    const explanations = quiz.questions.map((q) => ({
      questionId: q.id,
      explanation: q.explanation,
      sourceRefs: q.sourceRefs,
    }));

    return jsonOk({ ...graded, explanations }, requestId, 201);
  }

  // A63 GET /comparisons
  if (method === "GET" && pathStr === "/comparisons") {
    const idsParam = url.searchParams.get("ids") ?? "";
    const ids = idsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2);
    const releaseId =
      url.searchParams.get("releaseId") ?? store.state.exhibitions[0]?.activeReleaseId ?? "";
    const rel = store.state.releases.find((r) => r.id === releaseId);
    if (!rel) return jsonErr("NOT_FOUND", "Release không hợp lệ", requestId);

    const compared = ids
      .map((idOrSlug) => {
        const art = store.state.artifacts.find(
          (a) => a.id === idOrSlug || a.slug === idOrSlug || a.stableCode === idOrSlug,
        );
        if (!art) return null;
        const rev = store.state.artifactRevisions.find(
          (r) => r.artifactId === art.id && rel.artifactRevisionIds.includes(r.id),
        );
        if (!rev) return null;
        return {
          id: art.id,
          stableCode: art.stableCode,
          slug: art.slug,
          zoneCode: art.zoneCode,
          title: rev.title,
          periodFormatted: formatHistoricalPeriod(rev),
          fidelityType: rev.fidelityType,
          materials: rev.materialCodes,
          dimensionsNote: rev.dimensionsVerified
            ? rev.dimensionsNote
            : "Chưa đo kiểm chứng (không suy từ mesh minh họa)",
          repository: rev.repository ?? "Chưa rõ",
        };
      })
      .filter(Boolean);

    return jsonOk({ items: compared }, requestId);
  }

  // A64 POST /events
  if (method === "POST" && pathStr === "/events") {
    const session = resolveVisitorSession(req, store);
    if (!session) return jsonErr("UNAUTHORIZED", "Yêu cầu phiên khách", requestId);
    if (!validateVisitorCsrf(req)) return jsonErr("FORBIDDEN", "Sai X-CSRF-Token", requestId);
    const raw = await parseJsonSafely(req);
    const parsed = AnalyticsEventCreateSchema.safeParse(raw);
    if (!parsed.success) return jsonErr("VALIDATION_ERROR", "Event không thuộc allowlist", requestId);

    await store.mutate((draft) => {
      if (!draft.analyticsEvents.some((e) => e.dedupeId === parsed.data.dedupeId)) {
        draft.analyticsEvents.push({
          id: randomUUID(),
          dedupeId: parsed.data.dedupeId,
          sessionPseudonym: session.tokenHash.slice(0, 12),
          event: parsed.data.event,
          releaseId: parsed.data.releaseId,
          exhibitionId: parsed.data.exhibitionId,
          createdAt: new Date().toISOString(),
        });
      }
    });
    return jsonOk({ accepted: true }, requestId, 202);
  }

  return null;
}
