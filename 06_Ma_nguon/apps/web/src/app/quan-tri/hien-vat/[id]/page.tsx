"use client";

import { use, useEffect, useState } from "react";

interface RevisionDetail {
  id: string;
  title: string;
  summary: string;
  body: string;
  periodLabel: string;
  fidelityType: "SCAN" | "RECONSTRUCTION" | "ILLUSTRATION";
  materialCodes: string[];
  dimensionsNote: string | null;
  dimensionsVerified: boolean;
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
  const [periodLabel, setPeriodLabel] = useState("");
  const [fidelityType, setFidelityType] = useState<"SCAN" | "RECONSTRUCTION" | "ILLUSTRATION">("ILLUSTRATION");
  const [materialsCsv, setMaterialsCsv] = useState("");
  const [dimensionsNote, setDimensionsNote] = useState("");
  const [dimensionsVerified, setDimensionsVerified] = useState(false);
  const [assumptions, setAssumptions] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  function hydrateFields(r: RevisionDetail) {
    setRev(r);
    setTitle(r.title);
    setSummary(r.summary);
    setBody(r.body);
    setPeriodLabel(r.periodLabel ?? "");
    setFidelityType(r.fidelityType ?? "ILLUSTRATION");
    setMaterialsCsv((r.materialCodes ?? []).join(", "));
    setDimensionsNote(r.dimensionsNote ?? "");
    setDimensionsVerified(Boolean(r.dimensionsVerified));
    setAssumptions(r.assumptions ?? "");
  }

  async function loadLatest() {
    const res = await fetch("/api/v1/admin/artifacts");
    const json = (await res.json()) as {
      data?: { items: Array<{ id: string; stableCode: string; latestRevision: RevisionDetail | null }> };
    };
    const found = json.data?.items.find((a) => a.id === id);
    if (found?.latestRevision) {
      hydrateFields(found.latestRevision);
    } else if (found) {
      setTitle(`Hiện vật ${found.stableCode}`);
      setPeriodLabel("Chưa xác định");
      setFidelityType("ILLUSTRATION");
      setAssumptions("Bổ sung giả định phục dựng trước khi gửi duyệt");
    }
  }

  useEffect(() => {
    void loadLatest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function createNewDraft() {
    setMsg(null);
    const res = await fetch(`/api/v1/admin/artifacts/${id}/revisions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title ? `${title} (bản mới)` : "Bản nháp mới",
        summary: summary || "Mô tả tóm tắt",
        body: body || "Nội dung thuyết minh",
        periodLabel: periodLabel || "Chưa xác định",
        fidelityType,
        assumptions: assumptions || "Giả định phục dựng",
      }),
    });
    const json = (await res.json()) as { data?: RevisionDetail; error?: { message: string } };
    if (res.ok && json.data) {
      hydrateFields(json.data);
      setMsg(`Đã tạo bản nháp revision #${json.data.revisionNo}`);
    } else {
      setMsg(json.error?.message ?? "Không thể tạo revision mới");
    }
  }

  async function saveDraft() {
    if (!rev) return;
    setMsg(null);
    const materialCodes = materialsCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch(`/api/v1/admin/revisions/${rev.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedVersion: rev.rowVersion,
        title,
        summary,
        body,
        periodLabel,
        fidelityType,
        materialCodes,
        dimensionsNote: dimensionsNote || null,
        dimensionsVerified,
        assumptions: assumptions || null,
      }),
    });
    const json = (await res.json()) as { data?: RevisionDetail; error?: { message: string } };
    if (res.ok && json.data) {
      hydrateFields(json.data);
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
          {rev ? (
            <p className="text-xs text-stone-600">
              Revision #{rev.revisionNo} · Trạng thái: <strong>{rev.status}</strong> · rowVersion: {rev.rowVersion}
            </p>
          ) : (
            <p className="text-xs text-amber-800">Hiện vật chưa có revision DRAFT — nhấn &quot;+ Tạo Revision DRAFT mới&quot;.</p>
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Tiêu đề</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Niên đại / Giai đoạn (periodLabel)</label>
            <input value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} placeholder="Văn hóa Đông Sơn (~700 TCN - 100 SCN)" className="w-full rounded-xl border border-stone-300 px-3 py-2" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Mức độ trung thực (fidelityType)</label>
            <select
              value={fidelityType}
              onChange={(e) => setFidelityType(e.target.value as "SCAN" | "RECONSTRUCTION" | "ILLUSTRATION")}
              className="w-full rounded-xl border border-stone-300 px-3 py-2"
            >
              <option value="SCAN">SCAN (Quét thực)</option>
              <option value="RECONSTRUCTION">RECONSTRUCTION (Phục dựng)</option>
              <option value="ILLUSTRATION">ILLUSTRATION (Minh họa)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mã chất liệu (cách nhau dấu phẩy)</label>
            <input value={materialsCsv} onChange={(e) => setMaterialsCsv(e.target.value)} placeholder="dong, gom, da" className="w-full rounded-xl border border-stone-300 px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Ghi chú kích thước</label>
            <input value={dimensionsNote} onChange={(e) => setDimensionsNote(e.target.value)} placeholder="Đường kính mặt 78cm" className="w-full rounded-xl border border-stone-300 px-3 py-2" />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={dimensionsVerified}
            onChange={(e) => setDimensionsVerified(e.target.checked)}
            className="h-4 w-4"
          />
          <span>Kích thước đã được đo đạc & kiểm chứng thực tế (cho phép bật thước đo mét trên UI03)</span>
        </label>

        <div>
          <label className="block text-xs font-semibold mb-1">Tóm tắt</label>
          <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Nội dung chi tiết</label>
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Giả định / Lưu ý phục dựng (bắt buộc với RECONSTRUCTION/ILLUSTRATION)</label>
          <textarea rows={2} value={assumptions} onChange={(e) => setAssumptions(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!rev}
          onClick={() => void saveDraft()}
          className="rounded-xl bg-heritage-jade text-white px-5 py-2.5 text-sm font-semibold min-h-[44px] disabled:opacity-40"
        >
          Lưu bản nháp (PATCH)
        </button>
        <button
          type="button"
          disabled={!rev}
          onClick={() => void submitReview()}
          className="rounded-xl bg-heritage-bronze text-white px-5 py-2.5 text-sm font-semibold min-h-[44px] disabled:opacity-40"
        >
          Gửi duyệt (IN_REVIEW)
        </button>
      </div>
    </div>
  );
}
