"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";

interface DashboardData {
  exhibitionId: string;
  counts: {
    drafts: number;
    inReview: number;
    expiringRights: number;
    failedJobs: number;
    openFeedback: number;
  };
}

interface AdminArtifactRow {
  id: string;
  stableCode: string;
  slug: string;
  zoneCode: string;
  latestRevision: { id: string; title: string; status: string; revisionNo: number } | null;
}

export default function AdminDashboardPage() {
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [artifacts, setArtifacts] = useState<AdminArtifactRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [stableCode, setStableCode] = useState("");
  const [slug, setSlug] = useState("");
  const [zoneCode, setZoneCode] = useState("K1");
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const [dRes, aRes] = await Promise.all([fetch("/api/v1/admin/dashboard"), fetch("/api/v1/admin/artifacts")]);
    if (!dRes.ok) {
      setErr("Vui lòng đăng nhập nhân sự để xem bảng việc biên tập.");
      return;
    }
    const dJson = (await dRes.json()) as { data?: DashboardData };
    const aJson = (await aRes.json()) as { data?: { items: AdminArtifactRow[] } };
    setDash(dJson.data ?? null);
    setArtifacts(aJson.data?.items ?? []);
  }

  useEffect(() => {
    void refresh().catch(() => setErr("Lỗi tải dữ liệu dashboard"));
  }, []);

  async function createArtifact(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/admin/artifacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exhibitionId: dash?.exhibitionId,
        stableCode: stableCode.trim().toUpperCase(),
        slug: slug.trim().toLowerCase(),
        zoneCode,
      }),
    });
    const json = (await res.json()) as { data?: { id: string; stableCode: string }; error?: { message: string } };
    if (!res.ok || !json.data) {
      setMsg(json.error?.message ?? "Không thể tạo hiện vật mới (cần quyền EDITOR/ADMIN)");
      return;
    }
    setMsg(`Đã tạo hiện vật ${json.data.stableCode}. Nhấn Mở biên tập (UI15) để soạn Revision đầu tiên.`);
    setStableCode("");
    setSlug("");
    setShowCreate(false);
    await refresh();
  }

  if (err) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm">
        {err} <Link href="/nhan-su/dang-nhap" className="underline font-semibold ml-1">Đăng nhập ngay →</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold">Bảng việc biên tập & vận hành (UI14)</h1>
          <p className="text-sm text-stone-600">Theo dõi bản nháp, chờ duyệt Maker-Checker, quyền và báo sai.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-heritage-jade text-white px-4 py-2 text-xs font-semibold min-h-[42px]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>+ Tạo hiện vật mới (A21)</span>
        </button>
      </div>

      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      {showCreate && (
        <form onSubmit={(e) => void createArtifact(e)} className="rounded-2xl border border-heritage-stone bg-white p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm items-end">
          <div>
            <label htmlFor="new-stable-code" className="block text-xs font-semibold mb-1">Mã ổn định (vd: HV09)</label>
            <input
              id="new-stable-code"
              required
              value={stableCode}
              onChange={(e) => setStableCode(e.target.value)}
              placeholder="HV09"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 min-h-[42px]"
            />
          </div>
          <div>
            <label htmlFor="new-slug" className="block text-xs font-semibold mb-1">Slug URL</label>
            <input
              id="new-slug"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="binh-gom-men-ngoc"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 min-h-[42px]"
            />
          </div>
          <div>
            <label htmlFor="new-zone" className="block text-xs font-semibold mb-1">Phân khu</label>
            <select
              id="new-zone"
              value={zoneCode}
              onChange={(e) => setZoneCode(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 min-h-[42px]"
            >
              <option value="K1">K1: Vật liệu & kỹ thuật</option>
              <option value="K2">K2: Hoa văn & ý nghĩa</option>
              <option value="K3">K3: Đời sống & giao lưu</option>
            </select>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-heritage-bronze text-white px-4 py-2 text-xs font-semibold min-h-[42px]"
          >
            Lưu hiện vật
          </button>
        </form>
      )}

      {dash && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Bản nháp (DRAFT)", value: dash.counts.drafts },
            { label: "Chờ duyệt (IN_REVIEW)", value: dash.counts.inReview },
            { label: "Quyền sắp rà", value: dash.counts.expiringRights },
            { label: "Job lỗi", value: dash.counts.failedJobs },
            { label: "Báo sai mở", value: dash.counts.openFeedback },
          ].map((card) => (
            <div key={card.label} className="rounded-2xl border border-heritage-stone bg-white p-4">
              <div className="text-xs text-stone-500">{card.label}</div>
              <div className="text-2xl font-bold text-heritage-jade mt-1">{card.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-heritage-stone bg-white overflow-hidden">
        <div className="p-4 border-b border-heritage-stone font-semibold text-sm">
          Danh sách hiện vật trong triển lãm ({artifacts.length} — chọn để biên tập UI15)
        </div>
        <div className="divide-y divide-heritage-stone">
          {artifacts.map((art) => (
            <div key={art.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-semibold">
                  {art.stableCode} · {art.latestRevision?.title ?? art.slug}
                </div>
                <div className="text-xs text-stone-600">
                  Khu {art.zoneCode} · Rev #{art.latestRevision?.revisionNo ?? 0} · Trạng thái:{" "}
                  <span className="font-semibold">{art.latestRevision?.status ?? "CHƯA CÓ REVISION"}</span>
                </div>
              </div>
              <Link
                href={`/quan-tri/hien-vat/${art.id}`}
                className="rounded-xl bg-heritage-jade text-white px-3.5 py-2 text-xs font-semibold min-h-[38px] inline-flex items-center"
              >
                Mở biên tập (UI15)
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
