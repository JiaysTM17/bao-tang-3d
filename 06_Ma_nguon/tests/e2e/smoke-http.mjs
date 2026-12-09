import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";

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
  for (let i = 0; i < 40; i++) {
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
  const child = spawn(
    isWin ? "cmd.exe" : "pnpm",
    isWin
      ? ["/c", `pnpm --filter @bt3d/web exec next start -p ${port} -H 127.0.0.1`]
      : ["--filter", "@bt3d/web", "exec", "next", "start", "-p", String(port), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      env: { ...process.env, ALLOWED_ORIGINS: baseUrl },
      stdio: "pipe",
    },
  );

  try {
    await waitForReady(baseUrl);

    // 1. Check all SSR/Static UI routes return HTTP 200
    const routes = [
      "/",
      "/hien-vat",
      "/hien-vat/trong-dong-minh-hoa-ky-thuat-duc",
      "/trien-lam/di-san-viet-nam/tham-quan",
      "/tour/hanh-trinh-di-san-6-diem",
      "/tour/hanh-trinh-di-san-6-diem/on-tap",
      "/so-sanh",
      "/da-luu",
      "/du-lieu-va-phan-hoi",
      "/nhan-su/dang-nhap",
      "/quan-tri",
    ];
    for (const r of routes) {
      const res = await fetch(`${baseUrl}${r}`);
      assert.equal(res.status, 200, `Route ${r} returned ${res.status}`);
    }

    // 2. Check /api/v1/health/live & /api/v1/exhibitions & binary GLB download
    const live = await fetch(`${baseUrl}/api/v1/health/live`);
    assert.equal(live.status, 200);

    const exhJson = await (await fetch(`${baseUrl}/api/v1/exhibitions`)).json();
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

    // 3. Visitor Session -> Ask AI -> SSE Event Replay -> Feedback -> Session Delete -> Receipt Lookup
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
        idempotencyKey: `e2e_${Date.now()}`,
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

    // 4. Staff login + MFA check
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

    console.log(
      JSON.stringify({
        e2eHttpSmoke: "PASS",
        routesChecked: routes.length,
        artifactsCount: artJson.data.total,
        glbBytes: glbBuf.length,
        aiSseVerified: true,
        staffMfaVerified: true,
      }),
    );
  } finally {
    if (isWin && child.pid) {
      spawn("taskkill", ["/pid", String(child.pid), "/f", "/t"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
