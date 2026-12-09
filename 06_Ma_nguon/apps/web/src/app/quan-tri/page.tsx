"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface DashboardData {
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

  useEffect(() => {
    Promise.all([fetch("/api/v1/admin/dashboard"), fetch("/api/v1/admin/artifacts")])
      .then(async ([dRes, aRes]) => {
        if (!dRes.ok) {
          setErr("Vui lòng đăng nhập nhân sự để xem bảng việc biên tập.");
          return;
        }
        const dJson = (await dRes.json()) as { data?: DashboardData };
        const aJson = (await aRes.json()) as { data?: { items: AdminArtifactRow[] } };
        setDash(dJson.data ?? null);
        setArtifacts(aJson.data?.items ?? []);
      })
      .catch(() => setErr("Lỗi tải dữ liệu dashboard"));
  }, []);

  if (err) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm">
        {err} <Link href="/nhan-su/dang-nhap" className="underline font-semibold ml-1">Đăng nhập ngay →</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold">Bảng việc biên tập & vận hành (UI14)</h1>
        <p className="text-sm text-stone-600">Theo dõi bản nháp, chờ duyệt Maker-Checker, quyền và báo sai.</p>
      </div>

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
          Danh sách hiện vật trong triển lãm (chọn để biên tập UI15)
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
                  <span className="font-semibold">{art.latestRevision?.status ?? "N/A"}</span>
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
