import { getMuseumStore } from "@bt3d/db";
import { formatHistoricalPeriod } from "@bt3d/domain";

export const dynamic = "force-dynamic";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string; a?: string; b?: string }>;
}) {
  const sp = await searchParams;
  const store = await getMuseumStore();
  const rel = store.state.releases.find((r) => r.id === store.state.exhibitions[0]?.activeReleaseId);
  if (!rel) return null;

  const allItems = store.searchPublishedArtifacts({ releaseId: rel.id });
  const initialIds = sp.ids ? sp.ids.split(",") : [];
  const codeA = sp.a || initialIds[0] || "HV01";
  const codeB = sp.b || initialIds[1] || "HV02";

  const itemA = allItems.find((x) => x.artifact.stableCode === codeA || x.artifact.slug === codeA) ?? allItems[0];
  const itemB = allItems.find((x) => x.artifact.stableCode === codeB || x.artifact.slug === codeB) ?? allItems[1];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold">So sánh hai hồ sơ hiện vật (UI10)</h1>
        <p className="text-sm text-stone-600 mt-1">
          Chỉ so sánh các trường tương thích đã kiểm chứng; tuyệt đối không suy diễn số đo từ lưới minh họa.
        </p>
      </div>

      <form method="GET" className="rounded-2xl border border-heritage-stone bg-white p-4 flex flex-wrap gap-3 items-center">
        <select name="a" defaultValue={itemA?.artifact.stableCode} className="rounded-xl border border-stone-300 px-3 py-2 text-sm min-h-[44px]">
          {allItems.map((it) => (
            <option key={it.artifact.id} value={it.artifact.stableCode}>
              {it.artifact.stableCode} — {it.rev.title}
            </option>
          ))}
        </select>
        <span className="font-semibold text-sm">so với</span>
        <select name="b" defaultValue={itemB?.artifact.stableCode} className="rounded-xl border border-stone-300 px-3 py-2 text-sm min-h-[44px]">
          {allItems.map((it) => (
            <option key={it.artifact.id} value={it.artifact.stableCode}>
              {it.artifact.stableCode} — {it.rev.title}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-heritage-jade text-white px-5 py-2 text-sm font-semibold min-h-[44px]">
          Đối chiếu
        </button>
      </form>

      {itemA && itemB && (
        <div className="overflow-x-auto rounded-2xl border border-heritage-stone bg-white">
          <table className="w-full text-sm text-left">
            <thead className="bg-heritage-cream border-b border-heritage-stone">
              <tr>
                <th className="p-4 w-48">Thuộc tính</th>
                <th className="p-4">{itemA.artifact.stableCode}: {itemA.rev.title}</th>
                <th className="p-4">{itemB.artifact.stableCode}: {itemB.rev.title}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-heritage-stone">
              <tr>
                <td className="p-4 font-semibold">Phân khu</td>
                <td className="p-4">{itemA.artifact.zoneCode}</td>
                <td className="p-4">{itemB.artifact.zoneCode}</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold">Niên đại (lịch sử)</td>
                <td className="p-4">{formatHistoricalPeriod(itemA.rev)}</td>
                <td className="p-4">{formatHistoricalPeriod(itemB.rev)}</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold">Mức độ trung thực</td>
                <td className="p-4">{itemA.rev.fidelityType}</td>
                <td className="p-4">{itemB.rev.fidelityType}</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold">Chất liệu</td>
                <td className="p-4">{itemA.rev.materialCodes.join(", ")}</td>
                <td className="p-4">{itemB.rev.materialCodes.join(", ")}</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold">Kích thước kiểm chứng</td>
                <td className="p-4">
                  {itemA.rev.dimensionsVerified
                    ? itemA.rev.dimensionsNote
                    : "Chưa đo kiểm chứng (không suy từ mesh minh họa)"}
                </td>
                <td className="p-4">
                  {itemB.rev.dimensionsVerified
                    ? itemB.rev.dimensionsNote
                    : "Chưa đo kiểm chứng (không suy từ mesh minh họa)"}
                </td>
              </tr>
              <tr>
                <td className="p-4 font-semibold">Kho lưu trữ / Nguồn</td>
                <td className="p-4">{itemA.rev.repository ?? "Chưa rõ"}</td>
                <td className="p-4">{itemB.rev.repository ?? "Chưa rõ"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
