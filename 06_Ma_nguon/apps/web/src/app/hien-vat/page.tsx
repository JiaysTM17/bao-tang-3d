import Link from "next/link";
import { signAssetAccessToken } from "@bt3d/asset-tools";
import { getMuseumStore } from "@bt3d/db";
import { formatHistoricalPeriod } from "@bt3d/domain";
import { Search } from "lucide-react";
import { BookmarkMiniButton } from "@/features/visitor/BookmarkMiniButton";

export const dynamic = "force-dynamic";
const SIGNING_SECRET = process.env.ASSET_SIGNING_SECRET ?? "bt3d-dev-signing-secret";

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; room?: string; material?: string; fidelity?: string; locale?: string }>;
}) {
  const sp = await searchParams;
  const locale = sp.locale === "en" ? "en" : "vi";
  const store = await getMuseumStore();
  const rel = store.state.releases.find((r) => r.id === store.state.exhibitions[0]?.activeReleaseId);
  if (!rel) return null;

  const matched = store.searchPublishedArtifacts({
    releaseId: rel.id,
    q: sp.q,
    roomCode: sp.room,
    material: sp.material,
    fidelity: sp.fidelity,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold">
          {locale === "en" ? "Artifact Catalog & Search (UI02)" : "Danh mục & Tra cứu Hiện vật (UI02)"}
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          {locale === "en"
            ? "Supports accented & unaccented Vietnamese search, zone, material, and fidelity filters."
            : "Tìm kiếm tiếng Việt hỗ trợ có dấu hoặc không dấu, lọc theo phân khu, chất liệu và mức phục dựng."}
        </p>
      </div>

      <form method="GET" className="rounded-2xl border border-heritage-stone bg-white p-4 grid grid-cols-1 md:grid-cols-6 gap-3">
        <div className="md:col-span-2 relative">
          <label htmlFor="q" className="sr-only">Từ khóa</label>
          <input
            id="q"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="Tìm theo tên, mã HV, niên đại..."
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px]"
          />
        </div>
        <select name="room" defaultValue={sp.room ?? ""} className="rounded-xl border border-stone-300 px-3 py-2 text-sm min-h-[44px]">
          <option value="">Tất cả phân khu</option>
          <option value="K1">Khu 1: Vật liệu & kỹ thuật</option>
          <option value="K2">Khu 2: Hoa văn & ý nghĩa</option>
          <option value="K3">Khu 3: Đời sống & giao lưu</option>
        </select>
        <select name="material" defaultValue={sp.material ?? ""} className="rounded-xl border border-stone-300 px-3 py-2 text-sm min-h-[44px]">
          <option value="">Tất cả chất liệu</option>
          <option value="dong">Đồng thau / Hợp kim đồng</option>
          <option value="gom">Gốm men</option>
          <option value="da">Đá chạm khắc</option>
          <option value="go">Gỗ</option>
          <option value="dat-nung">Đất nung</option>
          <option value="giay-to">Tư liệu giấy / Bản đồ</option>
        </select>
        <select name="fidelity" defaultValue={sp.fidelity ?? ""} className="rounded-xl border border-stone-300 px-3 py-2 text-sm min-h-[44px]">
          <option value="">Mọi mức độ trung thực</option>
          <option value="SCAN">SCAN</option>
          <option value="RECONSTRUCTION">RECONSTRUCTION</option>
          <option value="ILLUSTRATION">ILLUSTRATION</option>
        </select>
        <div className="flex gap-2">
          <select name="locale" defaultValue={locale} aria-label="Ngôn ngữ hiển thị" className="rounded-xl border border-stone-300 px-2.5 py-2 text-sm min-h-[44px]">
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-heritage-jade text-white px-4 py-2.5 text-sm font-medium min-h-[44px]"
          >
            <Search className="h-4 w-4" />
            <span>Tìm kiếm</span>
          </button>
        </div>
      </form>

      <div className="text-sm text-stone-600">
        Tìm thấy <strong>{matched.length}</strong> hồ sơ trong Release #{rel.releaseNo}.
      </div>

      {matched.length === 0 ? (
        <div className="rounded-2xl border border-heritage-stone bg-white p-8 text-center text-sm text-stone-600">
          Không tìm thấy hiện vật phù hợp với bộ lọc hiện tại.{" "}
          <Link href="/hien-vat" className="underline text-heritage-jade font-medium">
            Đặt lại bộ lọc
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {matched.map(({ rev, artifact }) => {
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
            const trEn =
              locale === "en"
                ? store.state.translations.find(
                    (t) =>
                      t.targetLocale === "en" &&
                      (t.baseRevisionId === rev.id || t.subjectId === artifact.id),
                  )
                : undefined;
            const displayTitle = trEn?.title ?? rev.title;
            const displaySummary = trEn?.summary ?? rev.summary;

            return (
              <div
                key={artifact.id}
                className="rounded-2xl border border-heritage-stone bg-white overflow-hidden shadow-sm hover:border-heritage-jade transition-colors flex flex-col"
              >
                <Link href={`/hien-vat/${artifact.slug}${locale === "en" ? "?locale=en" : ""}`} className="flex-1 flex flex-col">
                  <div className="aspect-[4/3] bg-stone-900 relative">
                    {posterToken && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/v1/assets/file?token=${encodeURIComponent(posterToken)}`}
                        alt={displayTitle}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute top-3 left-3 rounded-full bg-black/70 text-white px-2.5 py-1 text-xs font-semibold">
                      {artifact.stableCode} · {artifact.zoneCode}
                    </span>
                  </div>
                  <div className="p-4 space-y-1 flex-1">
                    <div className="text-xs text-heritage-bronze font-semibold">
                      {formatHistoricalPeriod(rev)}
                    </div>
                    <h2 className="font-semibold text-base">{displayTitle}</h2>
                    <p className="text-xs text-stone-600 line-clamp-2">{displaySummary}</p>
                  </div>
                </Link>
                <div className="px-4 pb-3 flex items-center justify-between border-t border-heritage-stone/40 pt-2.5">
                  <span className="text-[11px] font-medium text-stone-500">{rev.fidelityType}</span>
                  <BookmarkMiniButton
                    item={{
                      id: artifact.id,
                      slug: artifact.slug,
                      stableCode: artifact.stableCode,
                      title: displayTitle,
                      zoneCode: artifact.zoneCode,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
