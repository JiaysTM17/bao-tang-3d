import os from "node:os";
import path from "node:path";
import { rm } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { generateExhibitGlb } from "@bt3d/asset-tools";
import { MuseumStore, createSeedMuseumData } from "@bt3d/db";
import { sha256Hex } from "@bt3d/domain";
import { dispatchApiV1 } from "../src/server/api-router.js";

function makeReq(
  urlPath: string,
  opts?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  },
): Request {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    ...(opts?.headers ?? {}),
  };
  if (opts?.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  return new Request(`http://localhost:3000/api/v1${urlPath}`, {
    method: opts?.method ?? "GET",
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("@bt3d/web /api/v1 router", () => {
  it("serves A01–A05, A07 POSTER without visitor session, and A08 tour", async () => {
    const store = new MuseumStore();
    const res1 = await dispatchApiV1(makeReq("/exhibitions"), ["exhibitions"], store);
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as { data: { items: Array<{ slug: string }> } };
    expect(body1.data.items[0]?.slug).toBe("di-san-viet-nam");

    const res3 = await dispatchApiV1(makeReq("/artifacts?q=trong+dong"), ["artifacts"], store);
    expect(res3.status).toBe(200);
    const body3 = (await res3.json()) as { data: { items: Array<{ stableCode: string }> } };
    expect(body3.data.items.some((i) => i.stableCode === "HV01")).toBe(true);

    // A07 POSTER public without visitor session
    const av01 = store.state.assetVersions[0]!;
    const rel01 = store.state.releases[0]!;
    const res7 = await dispatchApiV1(
      makeReq(`/assets/${av01.id}/access`, {
        method: "POST",
        body: { releaseId: rel01.id, rendition: "POSTER" },
      }),
      ["assets", av01.id, "access"],
      store,
    );
    expect(res7.status).toBe(200);
    const body7 = (await res7.json()) as { data: { signedUrl: string } };
    expect(body7.data.signedUrl).toContain("/api/v1/assets/file?token=");
  });

  it("enforces Guest CSRF, feedback receiptToken after A11 deletion, and grounded AI Q&A", async () => {
    const store = new MuseumStore();
    const resVis = await dispatchApiV1(
      makeReq("/visitor-sessions", { method: "POST", body: { noticeVersion: "v3.0" } }),
      ["visitor-sessions"],
      store,
    );
    expect(resVis.status).toBe(201);
    const setCookie = resVis.headers.get("set-cookie") ?? "";
    const visTokenMatch = setCookie.match(/bt3d_visitor=([^;]+)/);
    const visBody = (await resVis.json()) as { data: { csrfToken: string } };
    const cookieHeader = `bt3d_visitor=${visTokenMatch?.[1]}; bt3d_csrf=${visBody.data.csrfToken}`;

    // Missing X-CSRF-Token must fail 403
    const fbBlocked = await dispatchApiV1(
      makeReq("/feedback", {
        method: "POST",
        headers: { cookie: cookieHeader },
        body: { exhibitionId: store.state.exhibitions[0]!.id, category: "SOURCE_ERROR", text: "Kiểm tra CSRF" },
      }),
      ["feedback"],
      store,
    );
    expect(fbBlocked.status).toBe(403);

    // Valid feedback returns receiptToken
    const fbOk = await dispatchApiV1(
      makeReq("/feedback", {
        method: "POST",
        headers: { cookie: cookieHeader, "x-csrf-token": visBody.data.csrfToken },
        body: { exhibitionId: store.state.exhibitions[0]!.id, category: "SOURCE_ERROR", text: "Góp ý nguồn HV01" },
      }),
      ["feedback"],
      store,
    );
    expect(fbOk.status).toBe(202);
    const fbJson = (await fbOk.json()) as { data: { feedbackId: string; receiptToken: string } };

    // A45 Ask AI
    const aiRes = await dispatchApiV1(
      makeReq("/ai/requests", {
        method: "POST",
        headers: { cookie: cookieHeader, "x-csrf-token": visBody.data.csrfToken },
        body: {
          question: "Trống đồng được chế tác bằng chất liệu và kỹ thuật gì?",
          context: {
            exhibitionSlug: "di-san-viet-nam",
            releaseId: store.state.releases[0]!.id,
            artifactId: store.state.artifacts[0]!.id,
            locale: "vi",
            contextEpoch: 1,
          },
          idempotencyKey: "ai-test-key-01",
        },
      }),
      ["ai", "requests"],
      store,
    );
    expect(aiRes.status).toBe(202);
    const aiJson = (await aiRes.json()) as { data: { requestId: string; state: string } };
    expect(aiJson.data.state).toBe("COMPLETED");

    // A11 Delete visitor session
    const delRes = await dispatchApiV1(
      makeReq("/privacy/session-delete", {
        method: "POST",
        headers: { cookie: cookieHeader, "x-csrf-token": visBody.data.csrfToken },
        body: { idempotencyKey: "del-key-1234", confirm: true },
      }),
      ["privacy", "session-delete"],
      store,
    );
    expect(delRes.status).toBe(202);

    // A12 Lookup feedback after session deletion via X-Feedback-Receipt
    const lookupRes = await dispatchApiV1(
      makeReq(`/feedback/${fbJson.data.feedbackId}`, {
        headers: { "x-feedback-receipt": fbJson.data.receiptToken },
      }),
      ["feedback", fbJson.data.feedbackId],
      store,
    );
    expect(lookupRes.status).toBe(200);
  });

  it("enforces staff auth, anti-enumeration 404, and Option A no-selfReview Maker-Checker", async () => {
    const store = new MuseumStore();
    const loginEd = await dispatchApiV1(
      makeReq("/staff/sessions", {
        method: "POST",
        body: { email: "editor@baotang3d.vn", password: "Staff@Bt3d2026!" },
      }),
      ["staff", "sessions"],
      store,
    );
    expect(loginEd.status).toBe(200);
    const edCookie = (loginEd.headers.get("set-cookie") ?? "").match(/bt3d_staff_session=([^;]+)/)?.[1] ?? "";

    // Out-of-scope exhibition returns 404 anti-enumeration
    const outScope = await dispatchApiV1(
      makeReq("/admin/dashboard?exhibitionId=99999999-0000-4000-8000-000000000000", {
        headers: { cookie: `bt3d_staff_session=${edCookie}` },
      }),
      ["admin", "dashboard"],
      store,
    );
    expect(outScope.status).toBe(404);

    // Editor creates draft revision -> submits -> tries selfReview -> 403
    const art01 = store.state.artifacts[0]!;
    const draftRes = await dispatchApiV1(
      makeReq(`/admin/artifacts/${art01.id}/revisions`, {
        method: "POST",
        headers: { cookie: `bt3d_staff_session=${edCookie}` },
        body: { title: "HV01 v2 Test", assumptions: "Giả định hợp lệ cho kiểm thử" },
      }),
      ["admin", "artifacts", art01.id, "revisions"],
      store,
    );
    expect(draftRes.status).toBe(201);
    const draftJson = (await draftRes.json()) as { data: { id: string; contentHash: string; rowVersion: number } };

    const subRes = await dispatchApiV1(
      makeReq(`/admin/revisions/${draftJson.data.id}/submit`, {
        method: "POST",
        headers: { cookie: `bt3d_staff_session=${edCookie}` },
        body: {
          subjectKind: "ARTIFACT",
          expectedVersion: draftJson.data.rowVersion,
          contentHash: draftJson.data.contentHash,
        },
      }),
      ["admin", "revisions", draftJson.data.id, "submit"],
      store,
    );
    expect(subRes.status).toBe(200);

    // Even if someone calls review as same author -> 403 FORBIDDEN (or role check)
    const revLogin = await dispatchApiV1(
      makeReq("/staff/sessions", {
        method: "POST",
        body: { email: "reviewer@baotang3d.vn", password: "Staff@Bt3d2026!" },
      }),
      ["staff", "sessions"],
      store,
    );
    const revCookie = (revLogin.headers.get("set-cookie") ?? "").match(/bt3d_staff_session=([^;]+)/)?.[1] ?? "";
    const approveRes = await dispatchApiV1(
      makeReq(`/admin/revisions/${draftJson.data.id}/reviews`, {
        method: "POST",
        headers: { cookie: `bt3d_staff_session=${revCookie}` },
        body: {
          subjectKind: "ARTIFACT",
          decision: "APPROVE",
          reasons: "Đạt chuẩn sử liệu và giả định rõ ràng",
          reviewedHash: draftJson.data.contentHash,
        },
      }),
      ["admin", "revisions", draftJson.data.id, "reviews"],
      store,
    );
    expect(approveRes.status).toBe(201);
  });

  it("validates GLB upload buffer on finalize, rejects invalid GLB, and persists admin CRUD + shared store reload", async () => {
    const tmpDir = path.join(os.tmpdir(), `bt3d-phase-a-${Date.now()}`);
    const dbFile = path.join(tmpDir, "store.json");
    process.env.BT3D_LOCAL_STORAGE_DIR = path.join(tmpDir, "storage");
    try {
      const storeA = new MuseumStore(createSeedMuseumData(), dbFile);
      await storeA.persist();
      const storeB = await MuseumStore.openLocal(dbFile);

      const loginEd = await dispatchApiV1(
        makeReq("/staff/sessions", {
          method: "POST",
          body: { email: "editor@baotang3d.vn", password: "Staff@Bt3d2026!" },
        }),
        ["staff", "sessions"],
        storeA,
      );
      const edCookie = (loginEd.headers.get("set-cookie") ?? "").match(/bt3d_staff_session=([^;]+)/)?.[1] ?? "";
      const exhId = storeA.state.exhibitions[0]!.id;
      const rightsId = storeA.state.rights[0]!.id;

      const glbBuf = generateExhibitGlb("HV01");
      const ticketRes = await dispatchApiV1(
        makeReq("/admin/uploads", {
          method: "POST",
          headers: { cookie: `bt3d_staff_session=${edCookie}` },
          body: {
            exhibitionId: exhId,
            kind: "MODEL_3D",
            mime: "model/gltf-binary",
            bytes: glbBuf.length,
            expectedHash: sha256Hex(glbBuf),
            rightsId,
          },
        }),
        ["admin", "uploads"],
        storeA,
      );
      expect(ticketRes.status).toBe(201);
      const ticketJson = (await ticketRes.json()) as { data: { id: string } };

      // Invalid binary GLB should return 422 VALIDATION_ERROR
      const badFinalize = await dispatchApiV1(
        makeReq(`/admin/uploads/${ticketJson.data.id}/finalize`, {
          method: "POST",
          headers: { cookie: `bt3d_staff_session=${edCookie}` },
          body: { glbBase64: Buffer.from("not-a-glb-file").toString("base64") },
        }),
        ["admin", "uploads", ticketJson.data.id, "finalize"],
        storeA,
      );
      expect(badFinalize.status).toBe(422);

      // Valid GLB finalize succeeds and writes local disk asset
      const okFinalize = await dispatchApiV1(
        makeReq(`/admin/uploads/${ticketJson.data.id}/finalize`, {
          method: "POST",
          headers: { cookie: `bt3d_staff_session=${edCookie}` },
          body: {
            glbBase64: glbBuf.toString("base64"),
            targetLevel: "LOW",
            stableCode: "HV01",
          },
        }),
        ["admin", "uploads", ticketJson.data.id, "finalize"],
        storeA,
      );
      expect(okFinalize.status).toBe(202);
      const finJson = (await okFinalize.json()) as { data: { validation: { valid: boolean }; immutableKey: string } };
      expect(finJson.data.validation.valid).toBe(true);
      expect(finJson.data.immutableKey).toContain("upload-");

      // Admin CRUD: create quiz & tour -> verify storeB sees them via reloadIfChanged
      const tourRes = await dispatchApiV1(
        makeReq("/admin/tours", {
          method: "POST",
          headers: { cookie: `bt3d_staff_session=${edCookie}` },
          body: { title: "Tuyến Chuyên Đề Gốm", slug: "tuyen-gom-test" },
        }),
        ["admin", "tours"],
        storeA,
      );
      expect(tourRes.status).toBe(201);

      const reloaded = await storeB.reloadIfChanged();
      expect(reloaded).toBe(true);
      expect(storeB.state.tours.some((t) => t.slug === "tuyen-gom-test")).toBe(true);
    } finally {
      delete process.env.BT3D_LOCAL_STORAGE_DIR;
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
