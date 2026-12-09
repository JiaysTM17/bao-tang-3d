import { NextResponse } from "next/server";
import {
  generateExhibitGlb,
  renderExhibitPosterSvg,
  verifyAssetAccessToken,
} from "@bt3d/asset-tools";
import { getMuseumStore, readLocalAssetBuffer } from "@bt3d/db";
import { jsonErr, newRequestId } from "@/server/http";

const SIGNING_SECRET = process.env.ASSET_SIGNING_SECRET ?? "bt3d-dev-signing-secret";

export async function GET(req: Request) {
  const requestId = newRequestId(req);
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) return jsonErr("UNAUTHORIZED", "Thiếu token truy cập tài sản", requestId);

  const verified = verifyAssetAccessToken(token, SIGNING_SECRET);
  if (!verified.valid || !verified.assetVersionId || !verified.rendition) {
    return jsonErr("UNAUTHORIZED", "Token truy cập tài sản hết hạn hoặc không hợp lệ", requestId);
  }

  const store = await getMuseumStore();
  const av = store.state.assetVersions.find((a) => a.id === verified.assetVersionId);
  if (!av) return jsonErr("NOT_FOUND", "Không tìm thấy tài sản", requestId);

  const rights = store.state.rights.find((r) => r.id === av.rightsId);
  const displayAllowed = rights?.grants.some((g) => g.purpose === "display" && g.allowed);
  if (!rights || rights.status !== "APPROVED" || !displayAllowed) {
    return jsonErr("CONTENT_WITHDRAWN", "Tài sản đã bị thu hồi quyền hiển thị", requestId);
  }

  const placement = store.state.placements.find((p) => p.assetVersionId === av.id);
  const artRev = placement
    ? store.state.artifactRevisions.find((r) => r.id === placement.artifactRevisionId)
    : undefined;
  const art = artRev ? store.state.artifacts.find((a) => a.id === artRev.artifactId) : undefined;
  const stableCode = art?.stableCode ?? "HV01";

  const matchedRendition = av.renditions.find((r) => r.level === verified.rendition);

  if (verified.rendition === "POSTER") {
    const storedPoster = matchedRendition
      ? await readLocalAssetBuffer(matchedRendition.immutableKey)
      : null;
    const svg = storedPoster
      ? storedPoster.toString("utf8")
      : renderExhibitPosterSvg({
          stableCode,
          title: artRev?.title ?? stableCode,
          periodLabel: artRev?.periodLabel ?? "Bảo Tàng 3D",
          fidelityType: artRev?.fidelityType ?? "ILLUSTRATION",
          zoneCode: art?.zoneCode ?? "K1",
        });
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  }

  if (verified.rendition === "LOW" || verified.rendition === "HIGH") {
    const fallbackLow = av.renditions.find((r) => r.level === "LOW");
    const storedGlb =
      (matchedRendition ? await readLocalAssetBuffer(matchedRendition.immutableKey) : null) ??
      (fallbackLow ? await readLocalAssetBuffer(fallbackLow.immutableKey) : null);
    const glb = storedGlb ?? generateExhibitGlb(stableCode);
    return new NextResponse(new Uint8Array(glb), {
      status: 200,
      headers: {
        "Content-Type": "model/gltf-binary",
        "Cache-Control": "no-store",
      },
    });
  }

  return jsonErr("NOT_FOUND", "Định dạng rendition không khả dụng", requestId);
}
