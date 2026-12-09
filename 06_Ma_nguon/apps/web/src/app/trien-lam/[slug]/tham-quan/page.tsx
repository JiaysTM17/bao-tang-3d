import { notFound } from "next/navigation";
import { signAssetAccessToken } from "@bt3d/asset-tools";
import { getMuseumStore } from "@bt3d/db";
import { MuseumRoom3DClient, type RoomManifest } from "@/features/visitor/MuseumRoom3DClient";

export const dynamic = "force-dynamic";
const SIGNING_SECRET = process.env.ASSET_SIGNING_SECRET ?? "bt3d-dev-signing-secret";

export default async function Exhibition3DVisitPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await getMuseumStore();
  const exh = store.state.exhibitions.find((e) => e.slug === slug || e.id === slug);
  if (!exh || !exh.activeReleaseId) notFound();

  const rel = store.state.releases.find((r) => r.id === exh.activeReleaseId);
  if (!rel) notFound();

  const rooms: RoomManifest[] = store.state.roomRevisions
    .filter((rr) => rel.roomRevisionIds.includes(rr.id))
    .map((rr) => {
      const room = store.state.rooms.find((r) => r.id === rr.roomId)!;
      const placements = store.state.placements
        .filter((p) => p.roomRevisionId === rr.id)
        .sort((a, b) => a.order - b.order)
        .map((p) => {
          const rev = store.state.artifactRevisions.find((r) => r.id === p.artifactRevisionId)!;
          const art = store.state.artifacts.find((a) => a.id === rev.artifactId)!;
          const av = p.assetVersionId
            ? store.state.assetVersions.find((a) => a.id === p.assetVersionId)
            : undefined;
          const glbUrl =
            av && av.kind === "MODEL_3D"
              ? `/api/v1/assets/file?token=${encodeURIComponent(
                  signAssetAccessToken({
                    assetVersionId: av.id,
                    releaseId: rel.id,
                    rendition: "LOW",
                    secret: SIGNING_SECRET,
                  }).token,
                )}`
              : null;
          return {
            id: p.id,
            artifactId: art.id,
            stableCode: art.stableCode,
            slug: art.slug,
            title: rev.title,
            fidelityType: rev.fidelityType,
            assetKind: av?.kind ?? "IMAGE",
            glbUrl,
            transform: { position: p.transform.position },
          };
        });
      const waypoints = store.state.waypoints
        .filter((w) => w.roomRevisionId === rr.id)
        .sort((a, b) => a.order - b.order);

      return {
        id: rr.id,
        stableCode: room.stableCode,
        title: rr.title,
        description: rr.description,
        waypoints,
        placements,
      };
    });

  return (
    <MuseumRoom3DClient
      exhibitionSlug={exh.slug}
      exhibitionTitle={exh.title}
      releaseId={rel.id}
      rooms={rooms}
    />
  );
}
