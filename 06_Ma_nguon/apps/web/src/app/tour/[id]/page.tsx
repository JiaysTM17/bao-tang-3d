import { notFound } from "next/navigation";
import { getMuseumStore } from "@bt3d/db";
import { TourClient } from "@/features/visitor/TourClient";

export const dynamic = "force-dynamic";

export default async function TourPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = await getMuseumStore();
  const tour = store.state.tours.find((t) => t.id === id || t.slug === id);
  if (!tour) notFound();

  const steps = tour.steps.map((st) => {
    const rev = store.state.artifactRevisions.find((r) => r.id === st.artifactRevisionId)!;
    const art = store.state.artifacts.find((a) => a.id === rev.artifactId)!;
    const script = st.scriptRevisionId
      ? store.state.scripts.find((sc) => sc.id === st.scriptRevisionId)
      : undefined;
    return {
      stepNo: st.stepNo,
      artifactId: art.id,
      artifactSlug: art.slug,
      stableCode: art.stableCode,
      artifactTitle: rev.title,
      fidelityType: rev.fidelityType,
      scriptText: script?.text ?? st.narrationSummary,
    };
  });

  return <TourClient tour={{ ...tour, steps }} />;
}
