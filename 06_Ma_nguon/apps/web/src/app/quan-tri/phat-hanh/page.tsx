"use client";

import { useEffect, useState } from "react";

export default function AdminPublishPage() {
  const [releases, setReleases] = useState<Array<{ id: string; releaseNo: number; state: string; publishedAt: string | null }>>([]);
  const [inReviewRevs, setInReviewRevs] = useState<Array<{ id: string; title: string; contentHash: string }>>([]);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const [relRes, artRes] = await Promise.all([fetch("/api/v1/admin/releases"), fetch("/api/v1/admin/artifacts")]);
    if (relRes.ok) setReleases(((await relRes.json()) as { data?: { items: typeof releases } }).data?.items ?? []);
    if (artRes.ok) {
      const arts = ((await artRes.json()) as { data?: { items: Array<{ latestRevision: { id: string; title: string; status: string; contentHash: string } | null }> } }).data?.items ?? [];
      setInReviewRevs(
        arts.map((a) => a.latestRevision).filter((r): r is NonNullable<typeof r> => Boolean(r && r.status === "IN_REVIEW")),
      );
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function approveRev(rev: { id: string; contentHash: string }) {
    const res = await fetch(`/api/v1/admin/revisions/${rev.id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectKind: "ARTIFACT",
        decision: "APPROVE",
        reasons: "Đạt kiểm tra Maker-Checker tại UI19",
        reviewedHash: rev.contentHash,
      }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    setMsg(res.ok ? "Đã duyệt revision!" : (json.error?.message ?? "Không thể duyệt (kiểm tra quyền REVIEWER & cấm selfReview)"));
    await refresh();
  }

  async function createAndPublishRelease() {
    const cr = await fetch("/api/v1/admin/releases", { method: "POST" });
    const cJson = (await cr.json()) as { data?: { id: string }; error?: { message: string } };
    if (!cr.ok || !cJson.data) {
      setMsg(cJson.error?.message ?? "Cần quyền PUBLISHER/ADMIN để tạo Release");
      return;
    }
    const pub = await fetch(`/api/v1/admin/releases/${cJson.data.id}/publish`, { method: "POST" });
    setMsg(pub.ok ? "Đã xuất bản Release mới thành công!" : "Không thể xuất bản Release");
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between gap-3 items-center">
        <div>
          <h1 className="text-2xl font-serif font-bold">Kiểm duyệt Maker-Checker & Phát hành Release (UI19)</h1>
          <p className="text-sm text-stone-600">Nghiêm cấm selfReview (Option A); mỗi Release ghim đồng bộ nội dung, 3D và tri thức AI.</p>
        </div>
        <button
          type="button"
          onClick={() => void createAndPublishRelease()}
          className="rounded-xl bg-heritage-bronze text-white px-4 py-2 text-xs font-semibold min-h-[42px]"
        >
          Tạo & Phát hành Release mới
        </button>
      </div>

      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Hàng đợi chờ Reviewer duyệt ({inReviewRevs.length})</h2>
        {inReviewRevs.length === 0 ? (
          <p className="text-sm text-stone-500">Không có bản nháp nào đang chờ duyệt.</p>
        ) : (
          inReviewRevs.map((r) => (
            <div key={r.id} className="flex justify-between items-center py-2 border-b border-heritage-stone text-sm">
              <span>{r.title}</span>
              <button
                type="button"
                onClick={() => void approveRev(r)}
                className="rounded-lg bg-heritage-jade text-white px-3 py-1.5 text-xs font-semibold"
              >
                Duyệt (APPROVE)
              </button>
            </div>
          ))
        )}
      </section>

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Lịch sử Release ({releases.length})</h2>
        <div className="divide-y divide-heritage-stone text-sm">
          {releases.map((rel) => (
            <div key={rel.id} className="py-2.5 flex justify-between">
              <span className="font-medium">Release #{rel.releaseNo}</span>
              <span className="text-xs font-bold">{rel.state}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
