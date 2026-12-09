"use client";

import { use, useEffect, useState } from "react";

interface RevisionDetail {
  id: string;
  title: string;
  summary: string;
  body: string;
  assumptions: string | null;
  status: string;
  contentHash: string;
  rowVersion: number;
  revisionNo: number;
}

export default function AdminArtifactEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [rev, setRev] = useState<RevisionDetail | null>(null);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [assumptions, setAssumptions] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function loadLatest() {
    const res = await fetch("/api/v1/admin/artifacts");
    const json = (await res.json()) as {
      data?: { items: Array<{ id: string; latestRevision: RevisionDetail | null }> };
    };
    const found = json.data?.items.find((a) => a.id === id);
    if (found?.latestRevision) {
      setRev(found.latestRevision);
      setTitle(found.latestRevision.title);
      setSummary(found.latestRevision.summary);
      setBody(found.latestRevision.body);
      setAssumptions(found.latestRevision.assumptions ?? "");
    }
  }

  useEffect(() => {
    void loadLatest();
  }, [id]);

  async function createNewDraft() {
    setMsg(null);
    const res = await fetch(`/api/v1/admin/artifacts/${id}/revisions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: `${title} (bản mới)`, summary, body, assumptions }),
    });
    const json = (await res.json()) as { data?: RevisionDetail; error?: { message: string } };
    if (res.ok && json.data) {
      setRev(json.data);
      setTitle(json.data.title);
      setMsg(`Đã tạo bản nháp revision #${json.data.revisionNo}`);
    } else {
      setMsg(json.error?.message ?? "Không thể tạo revision mới");
    }
  }

  async function saveDraft() {
    if (!rev) return;
    setMsg(null);
    const res = await fetch(`/api/v1/admin/revisions/${rev.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedVersion: rev.rowVersion,
        title,
        summary,
        body,
        assumptions,
      }),
    });
    const json = (await res.json()) as { data?: RevisionDetail; error?: { message: string } };
    if (res.ok && json.data) {
      setRev(json.data);
      setMsg("Đã lưu thay đổi bản nháp.");
    } else {
      setMsg(json.error?.message ?? "Lỗi lưu bản nháp");
    }
  }

  async function submitReview() {
    if (!rev) return;
    setMsg(null);
    const res = await fetch(`/api/v1/admin/revisions/${rev.id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectKind: "ARTIFACT",
        expectedVersion: rev.rowVersion,
        contentHash: rev.contentHash,
      }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    if (res.ok) {
      await loadLatest();
      setMsg("Đã gửi revision sang trạng thái IN_REVIEW chờ Reviewer thẩm định.");
    } else {
      setMsg(json.error?.message ?? "Chưa thể gửi duyệt");
    }
  }

  return (
    <div className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-serif font-bold">Biên tập hiện vật (UI15)</h1>
          {rev && (
            <p className="text-xs text-stone-600">
              Revision #{rev.revisionNo} · Trạng thái: <strong>{rev.status}</strong> · rowVersion: {rev.rowVersion}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void createNewDraft()}
          className="rounded-xl border border-heritage-bronze text-heritage-bronze px-4 py-2 text-xs font-semibold min-h-[40px]"
        >
          + Tạo Revision DRAFT mới
        </button>
      </div>

      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      <div className="space-y-3 text-sm">
        <div>
          <label className="block text-xs font-semibold mb-1">Tiêu đề</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Tóm tắt</label>
          <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Nội dung chi tiết</label>
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Giả định / Lưu ý phục dựng (bắt buộc với ILLUSTRATION)</label>
          <textarea rows={2} value={assumptions} onChange={(e) => setAssumptions(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void saveDraft()}
          className="rounded-xl bg-heritage-jade text-white px-5 py-2.5 text-sm font-semibold min-h-[44px]"
        >
          Lưu bản nháp (PATCH)
        </button>
        <button
          type="button"
          onClick={() => void submitReview()}
          className="rounded-xl bg-heritage-bronze text-white px-5 py-2.5 text-sm font-semibold min-h-[44px]"
        >
          Gửi duyệt (IN_REVIEW)
        </button>
      </div>
    </div>
  );
}
