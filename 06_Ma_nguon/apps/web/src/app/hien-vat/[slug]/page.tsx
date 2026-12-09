import { notFound } from "next/navigation";
import { signAssetAccessToken } from "@bt3d/asset-tools";
import { getMuseumStore } from "@bt3d/db";
import { canShowMetricDimensions, formatHistoricalPeriod } from "@bt3d/domain";
import { ArtifactDetailClient } from "@/features/visitor/ArtifactDetailClient";

export const dynamic = "force-dynamic";
const SIGNING_SECRET = process.env.ASSET_SIGNING_SECRET ?? "bt3d-dev-signing-secret";

export default async function ArtifactDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await getMuseumStore();
  const rel = store.state.releases.find((r) => r.id === store.state.exhibitions[0]?.activeReleaseId);
  if (!rel) notFound();

  const artifact = store.state.artifacts.find(
    (a) => (a.slug === slug || a.id === slug) && !a.archivedAt,
  );
  if (!artifact) notFound();

  const rev = store.state.artifactRevisions.find(
    (r) => r.artifactId === artifact.id && rel.artifactRevisionIds.includes(r.id),
  );
  if (!rev) notFound();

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

  const posterUrl = av
    ? `/api/v1/assets/file?token=${encodeURIComponent(
        signAssetAccessToken({
          assetVersionId: av.id,
          releaseId: rel.id,
          rendition: "POSTER",
          secret: SIGNING_SECRET,
        }).token,
      )}`
    : null;

  return (
    <ArtifactDetailClient
      detail={{
        artifact,
        revision: {
          ...rev,
          periodFormatted: formatHistoricalPeriod(rev),
        },
        claims,
        asset: av
          ? {
              id: av.id,
              kind: av.kind,
              scaleStatus: av.scaleStatus,
              canMeasureMetric: canShowMetricDimensions(av.scaleStatus, rev.dimensionsVerified),
              hotspots: (hsSet?.hotspots ?? []).map((h) => ({
                id: h.id,
                nodePath: h.nodePath,
                localPosition: h.localPosition,
                label: h.labels.vi,
              })),
            }
          : null,
        releaseId: rel.id,
        posterUrl,
      }}
    />
  );
}
