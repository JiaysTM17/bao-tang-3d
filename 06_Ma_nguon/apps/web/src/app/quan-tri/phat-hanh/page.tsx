"use client";

import { useEffect, useState } from "react";

export default function AdminPublishPage() {
  const [releases, setReleases] = useState<Array<{ id: string; releaseNo: number; state: string; publishedAt: string | null }>>([]);
  const [inReviewRevs, setInReviewRevs] = useState<Array<{ id: string; title: string; contentHash: string }>>([]);
  const [rejectNote, setRejectNote] = useState("Cần bổ sung trích dẫn nguồn gốc");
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

  async function reviewRev(rev: { id: string; contentHash: string }, decision: "APPROVE" | "REQUEST_CHANGES") {
    const res = await fetch(`/api/v1/admin/revisions/${rev.id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectKind: "ARTIFACT",
        decision,
        reasons: decision === "APPROVE" ? "Đạt kiểm tra Maker-Checker tại UI19" : rejectNote,
        reviewedHash: rev.contentHash,
      }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    setMsg(
      res.ok
        ? decision === "APPROVE"
          ? "Đã duyệt revision!"
          : "Đã trả về CHANGES_REQUESTED!"
        : (json.error?.message ?? "Không thể thẩm định (kiểm tra quyền REVIEWER & cấm selfReview)"),
    );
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

  async function withdrawRelease(id: string) {
    const res = await fetch(`/api/v1/admin/releases/${id}/withdraw`, { method: "POST" });
    const json = (await res.json()) as { error?: { message: string } };
    setMsg(res.ok ? `Đã thu hồi Release ${id} (A41).` : (json.error?.message ?? "Không thể thu hồi Release"));
    await refresh();
  }

  async function reindexAiKnowledge() {
    setMsg(null);
    const res = await fetch("/api/v1/admin/knowledge-generations", { method: "POST" });
    const json = (await res.json()) as { data?: { generationId: string; indexedCount: number }; error?: { message: string } };
    setMsg(
      res.ok && json.data
        ? `Đã Re-index tri thức AI (${json.data.generationId}: ${json.data.indexedCount} chunks, A49).`
        : (json.error?.message ?? "Lỗi Re-index tri thức AI"),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between gap-3 items-center">
        <div>
          <h1 className="text-2xl font-serif font-bold">Kiểm duyệt Maker-Checker & Phát hành Release (UI19)</h1>
          <p className="text-sm text-stone-600">Nghiêm cấm selfReview (Option A); mỗi Release ghim đồng bộ nội dung, 3D và tri thức AI.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void reindexAiKnowledge()}
            className="rounded-xl border border-heritage-jade text-heritage-jade bg-white px-4 py-2 text-xs font-semibold min-h-[42px]"
          >
            Re-index Tri thức AI (A49)
          </button>
          <button
            type="button"
            onClick={() => void createAndPublishRelease()}
            className="rounded-xl bg-heritage-bronze text-white px-4 py-2 text-xs font-semibold min-h-[42px]"
          >
            Tạo & Phát hành Release mới
          </button>
        </div>
      </div>

      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h2 className="font-semibold">Hàng đợi chờ Reviewer duyệt ({inReviewRevs.length})</h2>
          <input
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            aria-label="Lý do trả lại chỉnh sửa"
            placeholder="Lý do nếu trả về chỉnh sửa..."
            className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs w-72"
          />
        </div>
        {inReviewRevs.length === 0 ? (
          <p className="text-sm text-stone-500">Không có bản nháp nào đang chờ duyệt.</p>
        ) : (
          inReviewRevs.map((r) => (
            <div key={r.id} className="flex flex-wrap justify-between items-center gap-3 py-2 border-b border-heritage-stone text-sm">
              <span>{r.title}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void reviewRev(r, "REQUEST_CHANGES")}
                  className="rounded-lg border border-amber-400 bg-amber-50 text-amber-950 px-3 py-1.5 text-xs font-semibold"
                >
                  Yêu cầu sửa (REQUEST_CHANGES)
                </button>
                <button
                  type="button"
                  onClick={() => void reviewRev(r, "APPROVE")}
                  className="rounded-lg bg-heritage-jade text-white px-3 py-1.5 text-xs font-semibold"
                >
                  Duyệt (APPROVE)
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Lịch sử Release ({releases.length})</h2>
        <div className="divide-y divide-heritage-stone text-sm">
          {releases.map((rel) => (
            <div key={rel.id} className="py-2.5 flex flex-wrap justify-between items-center gap-3">
              <div>
                <span className="font-medium">Release #{rel.releaseNo}</span>{" "}
                <span className="text-xs font-bold ml-2">({rel.state})</span>
              </div>
              {rel.state === "PUBLISHED" && (
                <button
                  type="button"
                  onClick={() => void withdrawRelease(rel.id)}
                  className="rounded-lg border border-red-300 text-red-800 px-3 py-1 text-xs font-semibold"
                >
                  Thu hồi Release (A41)
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
