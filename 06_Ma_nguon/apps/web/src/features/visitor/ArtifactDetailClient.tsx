"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, BookOpen, Box, Flag, Globe, Maximize2, Scale, X } from "lucide-react";
import { AiAssistantPanel } from "./AiAssistantPanel";
import { ArtifactViewer3D, type ViewerHotspot } from "./ArtifactViewer3D";
import { AudioNarrationBar } from "./AudioNarrationBar";
import { SourceDrawer, type SourceCitationTarget } from "./SourceDrawer";
import { toggleSaveArtifact } from "./visitor-client";

export interface ArtifactDetailPayload {
  artifact: { id: string; stableCode: string; slug: string; zoneCode: string };
  revision: {
    id: string;
    title: string;
    summary: string;
    body: string;
    periodFormatted: string;
    fidelityType: string;
    assumptions: string | null;
    credit: string | null;
    repository: string | null;
    dimensionsNote: string | null;
    dimensionsVerified: boolean;
    suggestedQuestions: string[];
  };
  locale: "vi" | "en";
  hasEnTranslation: boolean;
  narrationScript: string;
  claims: Array<{
    id: string;
    claimKey: string;
    claimText: string;
    sourceRevisionId: string;
    locatorId: string;
    sourceTitle: string;
    ownerOrg: string;
  }>;
  asset: {
    id: string;
    kind: "MODEL_3D" | "IMAGE" | "AUDIO";
    scaleStatus: string;
    canMeasureMetric: boolean;
    hotspots: ViewerHotspot[];
  } | null;
  releaseId: string;
  posterUrl: string | null;
}

export function ArtifactDetailClient({ detail }: { detail: ArtifactDetailPayload }) {
  const [citationTarget, setCitationTarget] = useState<SourceCitationTarget | null>(null);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(
    detail.asset?.hotspots[0]?.id ?? null,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const has3D = detail.asset?.kind === "MODEL_3D";

  function handleSave() {
    const res = toggleSaveArtifact({
      id: detail.artifact.id,
      slug: detail.artifact.slug,
      stableCode: detail.artifact.stableCode,
      title: detail.revision.title,
      zoneCode: detail.artifact.zoneCode,
      savedAt: new Date().toISOString(),
    });
    if (res.locked) {
      setSavedNotice("Trình duyệt đang khóa bộ nhớ cục bộ (localStorage).");
    } else {
      setSavedNotice(res.saved ? "Đã lưu hiện vật vào danh sách cục bộ." : "Đã bỏ lưu hiện vật.");
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide">
            <span className="rounded-full bg-heritage-jade text-white px-3 py-1">
              {detail.artifact.stableCode}
            </span>
            <span className="rounded-full bg-heritage-stone px-3 py-1">
              Phân khu {detail.artifact.zoneCode}
            </span>
            <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1">
              {detail.revision.fidelityType}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-heritage-ink pt-1">
            {detail.revision.title}
          </h1>
          <p className="text-sm text-heritage-bronze font-medium">{detail.revision.periodFormatted}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {detail.hasEnTranslation && (
            <div className="inline-flex rounded-xl border border-heritage-stone bg-white p-1 min-h-[44px] items-center">
              <Globe className="h-3.5 w-3.5 text-heritage-bronze mx-1.5" />
              <Link
                href={`/hien-vat/${detail.artifact.slug}`}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  detail.locale === "vi" ? "bg-heritage-jade text-white" : "text-stone-700"
                }`}
              >
                VI
              </Link>
              <Link
                href={`/hien-vat/${detail.artifact.slug}?locale=en`}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  detail.locale === "en" ? "bg-heritage-jade text-white" : "text-stone-700"
                }`}
              >
                EN
              </Link>
            </div>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl border border-heritage-stone bg-white px-4 py-2.5 text-sm font-medium hover:bg-heritage-stone/60 min-h-[44px]"
          >
            <Bookmark className="h-4 w-4 text-heritage-bronze" />
            <span>Lưu hiện vật</span>
          </button>
          <Link
            href={`/so-sanh?ids=${encodeURIComponent(detail.artifact.stableCode)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-heritage-stone bg-white px-4 py-2.5 text-sm font-medium hover:bg-heritage-stone/60 min-h-[44px]"
          >
            <Scale className="h-4 w-4 text-heritage-jade" />
            <span>So sánh</span>
          </Link>
          <Link
            href={`/du-lieu-va-phan-hoi?category=SOURCE_ERROR&artifactRevisionId=${encodeURIComponent(detail.revision.id)}&label=${encodeURIComponent(`${detail.artifact.stableCode} — ${detail.revision.title}`)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-950 hover:bg-amber-100 min-h-[44px]"
          >
            <Flag className="h-4 w-4" />
            <span>Báo sai hiện vật</span>
          </Link>
          {has3D && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-heritage-jade text-white px-4 py-2.5 text-sm font-medium min-h-[44px]"
            >
              <Maximize2 className="h-4 w-4" />
              <span>Mở Modal 3D (UI05)</span>
            </button>
          )}
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-xl bg-heritage-stone/50 px-4 py-2.5 text-sm font-medium">
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <ArtifactViewer3D
            assetVersionId={detail.asset?.id ?? null}
            releaseId={detail.releaseId}
            title={detail.revision.title}
            posterUrl={detail.posterUrl}
            has3D={Boolean(has3D)}
            scaleStatus={detail.asset?.scaleStatus ?? "ILLUSTRATIVE"}
            canMeasureMetric={Boolean(detail.asset?.canMeasureMetric)}
            hotspots={detail.asset?.hotspots ?? []}
            selectedHotspotId={selectedHotspotId}
            onSelectHotspot={setSelectedHotspotId}
          />

          <section className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-4">
            <h2 className="text-lg font-semibold">Hồ sơ thuyết minh & Xuất xứ</h2>
            <AudioNarrationBar scriptText={detail.narrationScript} locale={detail.locale} />
            <p className="text-sm leading-relaxed text-stone-800">{detail.revision.body}</p>

            {detail.revision.assumptions && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <strong>Lưu ý phục dựng / minh họa:</strong> {detail.revision.assumptions}
              </div>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-heritage-stone">
              <div>
                <dt className="text-xs text-stone-500">Cơ quan lưu trữ / Nguồn</dt>
                <dd className="font-medium">{detail.revision.repository ?? "Đang cập nhật"}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Kích thước & Độ chắc chắn</dt>
                <dd className="font-medium">
                  {detail.revision.dimensionsNote ?? "Chưa đo kiểm chứng"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-stone-500">Ghi công bản quyền (Credit)</dt>
                <dd className="font-medium">{detail.revision.credit ?? "Bảo Tàng 3D"}</dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <AiAssistantPanel
            exhibitionSlug="di-san-viet-nam"
            releaseId={detail.releaseId}
            artifactId={detail.artifact.id}
            artifactTitle={`${detail.artifact.stableCode} — ${detail.revision.title}`}
            suggestedQuestions={detail.revision.suggestedQuestions}
            onSelectCitation={setCitationTarget}
            onSelectHotspot={setSelectedHotspotId}
          />

          <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-heritage-bronze" />
              <span>Luận điểm & Nguồn sử liệu ({detail.claims.length})</span>
            </h2>
            {detail.claims.map((c) => (
              <div key={c.id} className="rounded-xl border border-heritage-stone bg-heritage-cream/50 p-3.5 text-sm space-y-2">
                <p>{c.claimText}</p>
                <button
                  type="button"
                  onClick={() =>
                    setCitationTarget({
                      sourceRevisionId: c.sourceRevisionId,
                      releaseId: detail.releaseId,
                      locatorId: c.locatorId,
                    })
                  }
                  className="text-xs font-semibold text-heritage-jade underline"
                >
                  Xem trích dẫn gốc: {c.sourceTitle} ({c.locatorId})
                </button>
              </div>
            ))}
          </section>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Modal xem riêng hiện vật 3D"
        >
          <div className="w-full max-w-4xl rounded-2xl bg-heritage-cream p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-heritage-stone pb-3">
              <div className="flex items-center gap-2 font-semibold">
                <Box className="h-5 w-5 text-heritage-jade" />
                <span>Xem riêng 3D (UI05) — {detail.revision.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng modal 3D"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-heritage-stone"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ArtifactViewer3D
              assetVersionId={detail.asset?.id ?? null}
              releaseId={detail.releaseId}
              title={detail.revision.title}
              posterUrl={detail.posterUrl}
              has3D={Boolean(has3D)}
              scaleStatus={detail.asset?.scaleStatus ?? "ILLUSTRATIVE"}
              canMeasureMetric={Boolean(detail.asset?.canMeasureMetric)}
              hotspots={detail.asset?.hotspots ?? []}
              selectedHotspotId={selectedHotspotId}
              onSelectHotspot={setSelectedHotspotId}
            />
          </div>
        </div>
      )}

      <SourceDrawer target={citationTarget} onClose={() => setCitationTarget(null)} />
    </div>
  );
}
