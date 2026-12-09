import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 3100;
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

async function waitForReady(baseUrl) {
  for (let i = 0; i < 45; i++) {
    try {
      const r = await fetch(`${baseUrl}/api/v1/health/ready`);
      if (r.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Timed out waiting for Next.js production server");
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const isWin = process.platform === "win32";

  // Isolate DB & storage in temp folder so E2E never pollutes local dev state
  const tmpDir = path.join(os.tmpdir(), `bt3d-e2e-${Date.now()}`);
  const dbPath = path.join(tmpDir, "e2e-store.json");
  const storageDir = path.join(tmpDir, "storage");

  const child = spawn(
    isWin ? "cmd.exe" : "pnpm",
    isWin
      ? ["/c", `pnpm --filter @bt3d/web exec next start -p ${port} -H 127.0.0.1`]
      : ["--filter", "@bt3d/web", "exec", "next", "start", "-p", String(port), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        ALLOWED_ORIGINS: baseUrl,
        BT3D_LOCAL_DB_PATH: dbPath,
        BT3D_LOCAL_STORAGE_DIR: storageDir,
      },
      stdio: "pipe",
    },
  );

  try {
    await waitForReady(baseUrl);

    // 1. Check all SSR/Static UI routes return HTTP 200
    const routes = [
      "/",
      "/hien-vat",
      "/hien-vat?material=dong&locale=en",
      "/hien-vat/trong-dong-minh-hoa-ky-thuat-duc",
      "/hien-vat/trong-dong-minh-hoa-ky-thuat-duc?locale=en",
      "/trien-lam/di-san-viet-nam/tham-quan",
      "/tour/hanh-trinh-di-san-6-diem",
      "/tour/hanh-trinh-di-san-6-diem/on-tap",
      "/so-sanh",
      "/da-luu",
      "/du-lieu-va-phan-hoi",
      "/nhan-su/dang-nhap",
      "/quan-tri",
      "/quan-tri/tu-lieu",
      "/quan-tri/tai-nguyen",
      "/quan-tri/khong-gian",
      "/quan-tri/phat-hanh",
      "/quan-tri/van-hanh",
      "/quan-tri/nhan-su",
      "/quan-tri/phan-hoi",
      "/quan-tri/hoc-tap",
    ];
    for (const r of routes) {
      const res = await fetch(`${baseUrl}${r}`);
      assert.equal(res.status, 200, `Route ${r} returned ${res.status}`);
    }

    // 2. Check /api/v1/health/live & /api/v1/exhibitions & GLB + POSTER download
    const live = await fetch(`${baseUrl}/api/v1/health/live`);
    assert.equal(live.status, 200);

    const exhJson = await (await fetch(`${baseUrl}/api/v1/exhibitions`)).json();
    const exhibitionId = exhJson.data.items[0].id;
    const releaseId = exhJson.data.items[0].activeReleaseId;
    const artJson = await (await fetch(`${baseUrl}/api/v1/artifacts?releaseId=${releaseId}`)).json();
    assert.equal(artJson.data.total, 12);
    const hv01 = artJson.data.items.find((x) => x.stableCode === "HV01");

    const accJson = await (
      await fetch(`${baseUrl}/api/v1/assets/${hv01.assetVersionId}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ releaseId, rendition: "LOW" }),
      })
    ).json();
    const glbRes = await fetch(`${baseUrl}${accJson.data.signedUrl}`);
    assert.equal(glbRes.status, 200);
    const glbBuf = Buffer.from(await glbRes.arrayBuffer());
    assert.equal(glbBuf.readUInt32LE(0), 0x46546c67, "GLB magic header mismatch");

    const posterAcc = await (
      await fetch(`${baseUrl}/api/v1/assets/${hv01.assetVersionId}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ releaseId, rendition: "POSTER" }),
      })
    ).json();
    const posterRes = await fetch(`${baseUrl}${posterAcc.data.signedUrl}`);
    assert.equal(posterRes.status, 200);
    assert.ok((await posterRes.text()).includes("<svg"));

    // 3. Visitor Session -> AI SSE -> Feedback + Receipt Lookup after Session Delete
    const visRes = await fetch(`${baseUrl}/api/v1/visitor-sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noticeVersion: "v3.0" }),
    });
    assert.equal(visRes.status, 201);
    const cookieHeader = (visRes.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
    const visData = await visRes.json();
    const csrf = visData.data.csrfToken;

    const aiRes = await fetch(`${baseUrl}/api/v1/ai/requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
        Origin: baseUrl,
        "X-CSRF-Token": csrf,
      },
      body: JSON.stringify({
        question: "Trống đồng được đúc bằng chất liệu gì?",
        context: {
          exhibitionSlug: "di-san-viet-nam",
          releaseId,
          artifactId: hv01.id,
          locale: "vi",
          contextEpoch: 1,
        },
        idempotencyKey: `e2e_ai_${Date.now()}`,
      }),
    });
    assert.equal(aiRes.status, 202);
    const aiData = await aiRes.json();

    const sseRes = await fetch(`${baseUrl}/api/v1/ai/requests/${aiData.data.requestId}/events`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(sseRes.status, 200);
    const sseText = await sseRes.text();
    assert.ok(sseText.includes("COMPLETED"), "SSE stream must emit COMPLETED result");

    const fbRes = await fetch(`${baseUrl}/api/v1/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
        Origin: baseUrl,
        "X-CSRF-Token": csrf,
      },
      body: JSON.stringify({
        exhibitionId,
        category: "SOURCE_ERROR",
        text: "Kiểm thử E2E luồng báo sai nguồn hiện vật.",
        consentEvidence: true,
      }),
    });
    assert.equal(fbRes.status, 202);
    const fbJson = await fbRes.json();

    const delRes = await fetch(`${baseUrl}/api/v1/privacy/session-delete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
        Origin: baseUrl,
        "X-CSRF-Token": csrf,
      },
      body: JSON.stringify({ idempotencyKey: `e2e_del_${Date.now()}`, confirm: true }),
    });
    assert.equal(delRes.status, 202);

    const receiptRes = await fetch(`${baseUrl}/api/v1/feedback/${fbJson.data.feedbackId}`, {
      headers: { "X-Feedback-Receipt": fbJson.data.receiptToken },
    });
    assert.equal(receiptRes.status, 200);

    // 4. Staff Admin Login + MFA -> Real GLB Upload Finalize -> Invite + Accept
    const loginRes = await fetch(`${baseUrl}/api/v1/staff/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@baotang3d.vn", password: "Admin@Bt3d2026!" }),
    });
    assert.equal(loginRes.status, 200);
    const staffCookie = (loginRes.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
    const loginJson = await loginRes.json();
    const mfaRes = await fetch(`${baseUrl}/api/v1/staff/mfa/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: staffCookie },
      body: JSON.stringify({ challengeId: loginJson.data.challengeId, code: "123456" }),
    });
    assert.equal(mfaRes.status, 200);

    const rightsList = await (await fetch(`${baseUrl}/api/v1/admin/rights`, { headers: { Cookie: staffCookie } })).json();
    const shaHex = crypto.createHash("sha256").update(glbBuf).digest("hex");
    const upRes = await fetch(`${baseUrl}/api/v1/admin/uploads`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: staffCookie },
      body: JSON.stringify({
        exhibitionId,
        kind: "MODEL_3D",
        bytes: glbBuf.length,
        mime: "model/gltf-binary",
        expectedHash: shaHex,
        rightsId: rightsList.data.items[0].id,
      }),
    });
    assert.equal(upRes.status, 201);
    const upJson = await upRes.json();

    const finRes = await fetch(`${baseUrl}/api/v1/admin/uploads/${upJson.data.id}/finalize`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: staffCookie },
      body: JSON.stringify({
        glbBase64: glbBuf.toString("base64"),
        targetLevel: "LOW",
        stableCode: "HV01",
      }),
    });
    assert.equal(finRes.status, 202);
    const finJson = await finRes.json();
    assert.equal(finJson.data.validation.valid, true);

    const invRes = await fetch(`${baseUrl}/api/v1/admin/staff/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: staffCookie },
      body: JSON.stringify({
        email: "new.curator@baotang3d.vn",
        exhibitionId,
        role: "EDITOR",
        expiresInHours: 24,
      }),
    });
    assert.equal(invRes.status, 201);
    const invJson = await invRes.json();

    const accInvRes = await fetch(`${baseUrl}/api/v1/staff/invitations/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inviteToken: invJson.data.inviteToken,
        name: "Curator Mới E2E",
        password: "Curator@2026!",
      }),
    });
    assert.equal(accInvRes.status, 201);

    console.log(
      JSON.stringify({
        e2eHttpSmoke: "PASS",
        routesChecked: routes.length,
        artifactsCount: artJson.data.total,
        glbBytes: glbBuf.length,
        aiSseVerified: true,
        feedbackReceiptVerified: true,
        glbUploadValidated: true,
        staffInviteAccepted: true,
      }),
    );
  } finally {
    if (isWin && child.pid) {
      spawn("taskkill", ["/pid", String(child.pid), "/f", "/t"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
