"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AIResultPayload } from "@bt3d/contracts";
import { AlertTriangle, BookOpen, Flag, Send, Sparkles, XCircle } from "lucide-react";
import { visitorMutate } from "./visitor-client";
import type { SourceCitationTarget } from "./SourceDrawer";

export function AiAssistantPanel({
  exhibitionSlug,
  releaseId,
  artifactId,
  artifactTitle,
  suggestedQuestions,
  onSelectCitation,
  onSelectHotspot,
}: {
  exhibitionSlug: string;
  releaseId: string;
  artifactId?: string;
  artifactTitle: string;
  suggestedQuestions: string[];
  onSelectCitation: (target: SourceCitationTarget) => void;
  onSelectHotspot?: (hotspotId: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [stageLabel, setStageLabel] = useState<string | null>(null);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [result, setResult] = useState<AIResultPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    return () => {
      esRef.current?.close();
    };
  }, []);

  async function fetchFinalResult(reqId: string) {
    const res = await fetch(`/api/v1/ai/requests/${reqId}`);
    const detail = (await res.json()) as { data?: AIResultPayload; error?: { message: string } };
    if (detail.data) {
      setResult(detail.data);
    } else {
      setErrorMsg(detail.error?.message ?? "Không thể đọc kết quả AI");
    }
    setStageLabel(null);
    setLoading(false);
  }

  async function submitQuestion(qText: string) {
    const trimmed = qText.trim();
    if (trimmed.length < 2) return;
    esRef.current?.close();
    setLoading(true);
    setStageLabel("QUEUED");
    setErrorMsg(null);
    setResult(null);

    const idemKey = `ai_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const createRes = await visitorMutate<{ requestId: string; state: string }>(
      "/api/v1/ai/requests",
      "POST",
      {
        question: trimmed,
        context: {
          exhibitionSlug,
          releaseId,
          artifactId,
          locale: "vi",
          contextEpoch: 1,
        },
        idempotencyKey: idemKey,
      },
    );

    if (!createRes.ok || !createRes.data) {
      setErrorMsg(createRes.error?.message ?? "Không thể gửi câu hỏi tới Trợ lý AI");
      setStageLabel(null);
      setLoading(false);
      return;
    }

    const reqId = createRes.data.requestId;
    setActiveRequestId(reqId);

    if (typeof window !== "undefined" && "EventSource" in window) {
      const es = new EventSource(`/api/v1/ai/requests/${reqId}/events`);
      esRef.current = es;
      let finished = false;
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as { state?: string };
          if (parsed.state) {
            setStageLabel(parsed.state);
            if (["COMPLETED", "REFUSED", "FAILED", "CANCELLED"].includes(parsed.state)) {
              finished = true;
              es.close();
              void fetchFinalResult(reqId);
            }
          }
        } catch {
          // Ignore malformed keepalive lines
        }
      };
      es.onerror = () => {
        es.close();
        if (!finished) {
          void fetchFinalResult(reqId);
        }
      };
      return;
    }

    await fetchFinalResult(reqId);
  }

  async function cancelRequest() {
    esRef.current?.close();
    if (!activeRequestId) return;
    await visitorMutate(`/api/v1/ai/requests/${activeRequestId}/cancel`, "POST", {});
    setStageLabel(null);
    setLoading(false);
  }

  return (
    <section
      aria-label="Trợ lý AI dẫn nguồn kiểm chứng"
      className="rounded-2xl border border-heritage-stone bg-white p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between gap-2 border-b border-heritage-stone pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-heritage-bronze" />
          <div>
            <h2 className="font-semibold text-base">Trợ lý AI có nguồn (UI06)</h2>
            <p className="text-xs text-stone-600">Ngữ cảnh đang khóa: {artifactTitle}</p>
          </div>
        </div>
        <span className="text-xs rounded-full bg-heritage-stone px-2.5 py-1 font-medium">
          10/10p · 40/ngày
        </span>
      </div>

      {suggestedQuestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestedQuestions.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => {
                setQuestion(sq);
                void submitQuestion(sq);
              }}
              className="text-left text-xs rounded-full border border-heritage-jade/40 bg-heritage-cream px-3 py-1.5 hover:bg-heritage-jade hover:text-white transition-colors min-h-[36px]"
            >
              {sq}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <label htmlFor="ai-question-input" className="sr-only">
          Câu hỏi về hiện vật
        </label>
        <input
          id="ai-question-input"
          type="text"
          maxLength={1000}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Hỏi về chất liệu, kỹ thuật, niên đại hoặc nguồn tư liệu..."
          className="flex-1 rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px] focus:outline-none focus:ring-2 focus:ring-heritage-jade"
        />
        {loading ? (
          <button
            type="button"
            onClick={() => void cancelRequest()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-heritage-lacquer px-4 py-2.5 text-sm font-medium text-white min-h-[44px]"
          >
            <XCircle className="h-4 w-4" />
            <span>Hủy</span>
          </button>
        ) : (
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-heritage-jade px-4 py-2.5 text-sm font-medium text-white hover:opacity-95 min-h-[44px]"
          >
            <Send className="h-4 w-4" />
            <span>Hỏi AI</span>
          </button>
        )}
      </form>

      {loading && stageLabel && (
        <div className="rounded-xl border border-heritage-stone bg-heritage-cream px-3.5 py-2 text-xs font-medium text-stone-700">
          Luồng SSE AI đang xử lý: <strong>{stageLabel}</strong>...
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {result && result.state === "REFUSED" && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm space-y-2">
          <div className="flex items-center gap-2 font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4" />
            <span>Từ chối trả lời khi thiếu căn cứ hoặc ngoài phạm vi</span>
          </div>
          <p className="text-amber-950">{result.refusalReason}</p>
        </div>
      )}

      {result && result.state === "COMPLETED" && (
        <div className="space-y-3">
          {result.answerBlocks.map((block) => (
            <div key={block.blockNo} className="rounded-xl bg-heritage-cream/70 border border-heritage-stone p-3.5 text-sm leading-relaxed">
              <p>{block.text}</p>
            </div>
          ))}

          {result.citations.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-stone-600">
                Nguồn kiểm chứng ({result.citations.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {result.citations.map((cit) => (
                  <button
                    key={cit.chunkId}
                    type="button"
                    onClick={() =>
                      onSelectCitation({
                        sourceRevisionId: cit.sourceRevisionId,
                        releaseId,
                        locatorId: cit.locatorId,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-heritage-bronze/40 bg-white px-3 py-1.5 text-xs font-medium text-heritage-ink hover:bg-heritage-stone/60 min-h-[36px]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-heritage-bronze" />
                    <span>{cit.sourceTitle} ({cit.locatorId})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {result.suggestedHotspotIds.length > 0 && onSelectHotspot && (
            <div className="flex flex-wrap gap-2 pt-1">
              {result.suggestedHotspotIds.map((hid) => (
                <button
                  key={hid}
                  type="button"
                  onClick={() => onSelectHotspot(hid)}
                  className="rounded-lg bg-heritage-jade/10 text-heritage-jade px-3 py-1 text-xs font-medium hover:bg-heritage-jade hover:text-white transition-colors"
                >
                  Xem điểm nhấn 3D: {hid}
                </button>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-heritage-stone/60 flex justify-end">
            <Link
              href={`/du-lieu-va-phan-hoi?category=AI_ERROR&label=${encodeURIComponent(`AI (${artifactTitle})`)}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-900 hover:underline"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Báo sai câu trả lời AI này</span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
