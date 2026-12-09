import Link from "next/link";
import { signAssetAccessToken } from "@bt3d/asset-tools";
import { getMuseumStore } from "@bt3d/db";
import { ArrowRight, Box, Compass, Layers, ShieldCheck, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";
const SIGNING_SECRET = process.env.ASSET_SIGNING_SECRET ?? "bt3d-dev-signing-secret";

export default async function ExhibitionHomePage() {
  const store = await getMuseumStore();
  const exh = store.state.exhibitions[0];
  const rel = exh?.activeReleaseId
    ? store.state.releases.find((r) => r.id === exh.activeReleaseId)
    : undefined;

  if (!exh || !rel) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center space-y-3">
        <h1 className="text-2xl font-serif font-bold">Chưa có triển lãm được phát hành công khai</h1>
        <p className="text-stone-600">Vui lòng kiểm tra trạng thái Release trong cổng quản trị CMS.</p>
      </div>
    );
  }

  const rooms = store.state.roomRevisions.filter((rr) => rel.roomRevisionIds.includes(rr.id));
  const artifacts = store.searchPublishedArtifacts({ releaseId: rel.id });
  const tour = store.state.tours.find((t) => rel.tourRevisionIds.includes(t.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-10">
      {/* Hero Banner (UI01) */}
      <section className="rounded-3xl bg-heritage-ink text-heritage-cream p-8 md:p-12 shadow-xl relative overflow-hidden">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-heritage-bronze/25 border border-heritage-bronze/50 px-3.5 py-1 text-xs font-semibold text-amber-200">
            <span>Release #{rel.releaseNo} · {exh.operatorName}</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-serif font-bold leading-tight">
            {exh.title}
          </h1>
          <p className="text-stone-300 text-base md:text-lg leading-relaxed">
            {exh.description}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={`/trien-lam/${exh.slug}/tham-quan`}
              className="inline-flex items-center gap-2 rounded-xl bg-heritage-bronze px-5 py-3 text-sm font-semibold text-white hover:opacity-95 min-h-[48px]"
            >
              <Box className="h-4 w-4" />
              <span>Vào không gian 3D (3 khu)</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            {tour && (
              <Link
                href={`/tour/${tour.slug}`}
                className="inline-flex items-center gap-2 rounded-xl bg-heritage-jade px-5 py-3 text-sm font-semibold text-white hover:opacity-95 min-h-[48px]"
              >
                <Compass className="h-4 w-4" />
                <span>Bắt đầu Tour 6 điểm</span>
              </Link>
            )}
            <Link
              href="/hien-vat"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-500 px-5 py-3 text-sm font-semibold text-heritage-cream hover:bg-white/10 min-h-[48px]"
            >
              <Layers className="h-4 w-4" />
              <span>Tra cứu danh mục 2D (12 hồ sơ)</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {rooms.map((rr, idx) => (
          <div key={rr.id} className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-2 shadow-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-heritage-bronze">
              Phân khu 0{idx + 1}
            </div>
            <h2 className="text-lg font-serif font-bold">{rr.title}</h2>
            <p className="text-sm text-stone-600 leading-relaxed">{rr.description}</p>
          </div>
        ))}
      </section>

      {/* 12 Curated Exhibits Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-serif font-bold">12 Hồ sơ hiện vật tiêu biểu (HV01–HV12)</h2>
            <p className="text-sm text-stone-600">
              6 hiện vật có mô hình 3D GLB tương tác và 6 hồ sơ tư liệu ảnh 2D kiểm chứng nguồn.
            </p>
          </div>
          <Link href="/hien-vat" className="text-sm font-semibold text-heritage-jade underline">
            Lọc & Tìm kiếm →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {artifacts.map(({ rev, artifact }) => {
            const plc = store.state.placements.find((p) => p.artifactRevisionId === rev.id);
            const av = plc?.assetVersionId
              ? store.state.assetVersions.find((a) => a.id === plc.assetVersionId)
              : undefined;
            const posterToken = av
              ? signAssetAccessToken({
                  assetVersionId: av.id,
                  releaseId: rel.id,
                  rendition: "POSTER",
                  secret: SIGNING_SECRET,
                }).token
              : null;

            return (
              <Link
                key={artifact.id}
                href={`/hien-vat/${artifact.slug}`}
                className="group rounded-2xl border border-heritage-stone bg-white overflow-hidden shadow-sm hover:shadow-md hover:border-heritage-jade transition-all flex flex-col"
              >
                <div className="aspect-[4/3] bg-stone-900 overflow-hidden relative">
                  {posterToken && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/v1/assets/file?token=${encodeURIComponent(posterToken)}`}
                      alt={rev.title}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  )}
                  <span className="absolute top-3 left-3 rounded-full bg-black/70 text-white px-2.5 py-1 text-xs font-semibold">
                    {artifact.stableCode} · {av?.kind === "MODEL_3D" ? "3D GLB" : "2D"}
                  </span>
                  <span className="absolute top-3 right-3 rounded-full bg-amber-100 text-amber-900 px-2.5 py-1 text-xs font-semibold">
                    {rev.fidelityType}
                  </span>
                </div>
                <div className="p-4 space-y-1.5 flex-1">
                  <div className="text-xs text-heritage-bronze font-semibold">{rev.periodLabel}</div>
                  <h3 className="font-semibold text-base group-hover:text-heritage-jade">{rev.title}</h3>
                  <p className="text-xs text-stone-600 line-clamp-2">{rev.summary}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-heritage-stone bg-white p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex gap-3">
          <Sparkles className="h-6 w-6 text-heritage-bronze shrink-0" />
          <div>
            <h3 className="font-semibold">Trợ lý AI có dẫn nguồn (RAG)</h3>
            <p className="text-sm text-stone-600 mt-1">
              Mọi câu trả lời đều bắt buộc gắn citation vào tư liệu đã duyệt và từ chối khi thiếu căn cứ hoặc đo kích thước từ mô hình minh họa.
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <ShieldCheck className="h-6 w-6 text-heritage-jade shrink-0" />
          <div>
            <h3 className="font-semibold">Minh bạch dữ liệu & Quy trình duyệt</h3>
            <p className="text-sm text-stone-600 mt-1">
              Không yêu cầu tài khoản cho khách tham quan; hỗ trợ xóa phiên theo yêu cầu và báo sai nội dung gắn mã biên nhận kiểm tra.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
