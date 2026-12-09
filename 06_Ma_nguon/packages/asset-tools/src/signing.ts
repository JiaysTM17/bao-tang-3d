import { createHmac, timingSafeEqual } from "node:crypto";
import type { RenditionLevel } from "@bt3d/contracts";

export const MAX_SIGNED_URL_TTL_SECONDS = 300; // <= 5 minutes per BT04 / BR28

export function signAssetAccessToken(params: {
  assetVersionId: string;
  releaseId: string;
  rendition: RenditionLevel;
  secret: string;
  ttlSeconds?: number;
  nowSeconds?: number;
}): { token: string; expiresAt: string } {
  const ttl = Math.min(params.ttlSeconds ?? MAX_SIGNED_URL_TTL_SECONDS, MAX_SIGNED_URL_TTL_SECONDS);
  const nowSec = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const exp = nowSec + ttl;
  const payload = `${params.assetVersionId}:${params.releaseId}:${params.rendition}:${exp}`;
  const sig = createHmac("sha256", params.secret).update(payload).digest("base64url");
  const token = Buffer.from(`${payload}:${sig}`, "utf8").toString("base64url");
  return {
    token,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyAssetAccessToken(
  token: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): { valid: boolean; assetVersionId?: string; releaseId?: string; rendition?: RenditionLevel } {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const parts = decoded.split(":");
    if (parts.length !== 5) return { valid: false };
    const [assetVersionId, releaseId, rendition, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < nowSeconds) return { valid: false };
    const payload = `${assetVersionId}:${releaseId}:${rendition}:${expStr}`;
    const expectedSig = createHmac("sha256", secret).update(payload).digest("base64url");
    const a = Buffer.from(sig ?? "", "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return { valid: false };
    return {
      valid: true,
      assetVersionId,
      releaseId,
      rendition: rendition as RenditionLevel,
    };
  } catch {
    return { valid: false };
  }
}

export function renderExhibitPosterSvg(params: {
  stableCode: string;
  title: string;
  periodLabel: string;
  fidelityType: string;
  zoneCode: string;
}): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const palette: Record<string, [string, string, string]> = {
    K1: ["#2A2118", "#B5833E", "#F6EFE2"],
    K2: ["#1A2B26", "#C89B54", "#F4F1EA"],
    K3: ["#1E2534", "#D49B54", "#F3EFE8"],
  };
  const [bg, accent, fg] = palette[params.zoneCode] ?? palette.K1!;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 960" width="1280" height="960">
  <defs>
    <radialGradient id="glow" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="960" fill="${bg}"/>
  <rect width="1280" height="960" fill="url(#glow)"/>
  <rect x="48" y="48" width="1184" height="864" rx="24" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="640" cy="410" r="190" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="3"/>
  <circle cx="640" cy="410" r="135" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="2"/>
  <text x="640" y="428" text-anchor="middle" font-family="Georgia, serif" font-size="68" font-weight="bold" fill="${fg}">${esc(params.stableCode)}</text>
  <text x="96" y="130" font-family="system-ui, sans-serif" font-size="24" letter-spacing="3" fill="${accent}">BẢO TÀNG 3D · ${esc(params.zoneCode)} · ${esc(params.fidelityType)}</text>
  <text x="640" y="715" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="bold" fill="${fg}">${esc(params.title)}</text>
  <text x="640" y="775" text-anchor="middle" font-family="system-ui, sans-serif" font-size="26" fill="${accent}">${esc(params.periodLabel)}</text>
</svg>`;
}
