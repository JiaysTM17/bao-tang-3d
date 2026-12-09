"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, Trash2, CheckCircle2, Search } from "lucide-react";
import { visitorMutate } from "@/features/visitor/visitor-client";

export default function PrivacyAndFeedbackPage() {
  const [category, setCategory] = useState<"SOURCE_ERROR" | "AI_ERROR" | "MODEL_3D_ERROR" | "TECHNICAL_ERROR">("SOURCE_ERROR");
  const [artifactRevisionId, setArtifactRevisionId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const [receipt, setReceipt] = useState<{ feedbackId: string; receiptToken: string } | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
  const [lookupId, setLookupId] = useState("");
  const [lookupToken, setLookupToken] = useState("");
  const [lookupResult, setLookupResult] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const cat = sp.get("category");
    if (cat === "SOURCE_ERROR" || cat === "AI_ERROR" || cat === "MODEL_3D_ERROR" || cat === "TECHNICAL_ERROR") {
      setCategory(cat);
    }
    const revId = sp.get("artifactRevisionId");
    if (revId) setArtifactRevisionId(revId);
    const label = sp.get("label");
    if (label && !text) {
      setText(`[${label}] `);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const exhRes = await fetch("/api/v1/exhibitions");
    const exhJson = (await exhRes.json()) as { data?: { items: Array<{ id: string }> } };
    const exhibitionId = exhJson.data?.items[0]?.id ?? "10000000-0000-4000-8000-000000000001";

    const res = await visitorMutate<{ feedbackId: string; receiptToken: string }>(
      "/api/v1/feedback",
      "POST",
      {
        exhibitionId,
        context: artifactRevisionId ? { artifactRevisionId } : {},
        category,
        text,
        consentEvidence: consent,
        selectedExcerpts: consent ? ["Bằng chứng trích dẫn được người dùng đồng ý đính kèm"] : [],
      },
    );
    if (res.ok && res.data) {
      setReceipt(res.data);
      setLookupId(res.data.feedbackId);
      setLookupToken(res.data.receiptToken);
      setText("");
    } else {
      setErrorMsg(res.error?.message ?? "Không thể gửi phản hồi");
    }
  }

  async function deleteSession() {
    setErrorMsg(null);
    const res = await visitorMutate<{ deleted: boolean }>("/api/v1/privacy/session-delete", "POST", {
      idempotencyKey: `del_${Date.now()}`,
      confirm: true,
    });
    if (res.ok) {
      setDeleteStatus("Đã xóa phiên khách, thu hồi cookie và ghi tombstone vào DeletionJournal (28 ngày).");
    } else {
      setErrorMsg(res.error?.message ?? "Chưa có phiên khách đang hoạt động để xóa.");
    }
  }

  async function lookupFeedback(e: React.FormEvent) {
    e.preventDefault();
    setLookupResult(null);
    const res = await fetch(`/api/v1/feedback/${encodeURIComponent(lookupId)}`, {
      headers: { "X-Feedback-Receipt": lookupToken },
    });
    const json = (await res.json()) as { data?: { state: string; category: string; severity: string }; error?: { message: string } };
    if (json.data) {
      setLookupResult(`Trạng thái: ${json.data.state} · Phân loại: ${json.data.category} (${json.data.severity})`);
    } else {
      setLookupResult(json.error?.message ?? "Không tìm thấy biên nhận phản hồi.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-serif font-bold">Quyền riêng tư, Xóa phiên & Báo sai nội dung (UI12)</h1>
        <p className="text-sm text-stone-600 mt-1">
          Khách tham quan không cần tài khoản. Phản hồi báo sai cấp mã biên nhận một lần (`receiptToken`) để tra cứu ngay cả sau khi xóa phiên.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {/* A11 Delete Session */}
      <section className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-3">
        <h2 className="font-semibold text-lg flex items-center gap-2">
          <Trash2 className="h-5 w-5 text-heritage-lacquer" />
          <span>Xóa dữ liệu phiên hiện tại (F32 / A11)</span>
        </h2>
        <p className="text-sm text-stone-600">
          Hủy phiên khách, xóa lịch sử chat AI thô trong phiên và ghi nhận tombstone vào DeletionJournal tối thiểu 28 ngày.
        </p>
        <button
          type="button"
          onClick={() => void deleteSession()}
          className="rounded-xl bg-heritage-lacquer text-white px-5 py-2.5 text-sm font-semibold min-h-[44px]"
        >
          Xóa dữ liệu phiên ngay
        </button>
        {deleteStatus && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 text-sm text-emerald-900">
            {deleteStatus}
          </div>
        )}
      </section>

      {/* A10 Report Feedback */}
      <section className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-4">
        <h2 className="font-semibold text-lg flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-heritage-bronze" />
          <span>Gửi báo sai nội dung / lỗi 3D / AI (F30 / A10)</span>
        </h2>
        <form onSubmit={(e) => void submitFeedback(e)} className="space-y-4">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px]"
          >
            <option value="SOURCE_ERROR">Sai lệch nguồn / sử liệu</option>
            <option value="AI_ERROR">Lỗi câu trả lời / trích dẫn AI</option>
            <option value="MODEL_3D_ERROR">Lỗi mô hình 3D / hotspot</option>
            <option value="TECHNICAL_ERROR">Lỗi kỹ thuật / giao diện</option>
          </select>

          <textarea
            required
            minLength={5}
            maxLength={2000}
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Mô tả chi tiết điểm cần kiểm tra hoặc khắc phục..."
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
          />

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>Tôi đồng ý đính kèm đoạn trích ngữ cảnh đã chọn (không tự động gửi toàn bộ lịch sử chat).</span>
          </label>

          <button
            type="submit"
            className="rounded-xl bg-heritage-jade text-white px-5 py-2.5 text-sm font-semibold min-h-[44px]"
          >
            Gửi báo sai
          </button>
        </form>

        {receipt && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm space-y-1">
            <div className="font-semibold flex items-center gap-1.5 text-emerald-900">
              <CheckCircle2 className="h-4 w-4" />
              <span>Đã tiếp nhận báo sai! Hãy lưu lại mã biên nhận (chỉ hiển thị một lần):</span>
            </div>
            <div>Mã báo sai (`feedbackId`): <code>{receipt.feedbackId}</code></div>
            <div>Mã biên nhận (`receiptToken`): <code>{receipt.receiptToken}</code></div>
          </div>
        )}
      </section>

      {/* A12 Lookup Feedback */}
      <section className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-4">
        <h2 className="font-semibold text-lg flex items-center gap-2">
          <Search className="h-5 w-5 text-heritage-jade" />
          <span>Tra cứu trạng thái xử lý theo biên nhận (A12)</span>
        </h2>
        <form onSubmit={(e) => void lookupFeedback(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            placeholder="feedbackId (vd: fb_...)"
            className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px]"
          />
          <input
            value={lookupToken}
            onChange={(e) => setLookupToken(e.target.value)}
            placeholder="receiptToken (vd: rtok_...)"
            className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px]"
          />
          <button type="submit" className="rounded-xl bg-heritage-bronze text-white px-4 py-2.5 text-sm font-semibold min-h-[44px]">
            Kiểm tra trạng thái
          </button>
        </form>
        {lookupResult && <p className="text-sm font-medium text-heritage-jade">{lookupResult}</p>}
      </section>
    </div>
  );
}
