"use client";

import { useEffect, useState } from "react";
import { BookOpen, ExternalLink, X } from "lucide-react";

export interface SourceCitationTarget {
  sourceRevisionId: string;
  releaseId: string;
  locatorId?: string;
}

interface CitationData {
  sourceRevisionId: string;
  title: string;
  ownerOrg: string;
  canonicalUrl: string | null;
  locatorId: string;
  locatorLabel: string;
  excerpt: string;
}

export function SourceDrawer({
  target,
  onClose,
}: {
  target: SourceCitationTarget | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<CitationData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    let active = true;
    setData(null);
    setError(null);
    const params = new URLSearchParams({
      releaseId: target.releaseId,
      locatorId: target.locatorId ?? "loc_01",
    });
    fetch(`/api/v1/sources/${target.sourceRevisionId}/citation?${params.toString()}`)
      .then((r) => r.json())
      .then((json: { data?: CitationData; error?: { message: string } }) => {
        if (!active) return;
        if (json.data) setData(json.data);
        else setError(json.error?.message ?? "Không thể tải đoạn trích dẫn");
      })
      .catch(() => {
        if (active) setError("Lỗi kết nối khi tải tư liệu");
      });
    return () => {
      active = false;
    };
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose]);

  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Drawer nguồn tư liệu kiểm chứng"
    >
      <div className="h-full w-full max-w-lg bg-heritage-cream shadow-2xl border-l border-heritage-stone p-6 overflow-y-auto flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 border-b border-heritage-stone pb-3">
          <div className="flex items-center gap-2 text-heritage-jade font-semibold">
            <BookOpen className="h-5 w-5" />
            <span>Drawer Nguồn Kiểm Chứng (UI07)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng drawer nguồn"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-heritage-stone"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            {error}
          </div>
        )}

        {!data && !error && <p className="text-sm text-stone-600">Đang tải đoạn trích dẫn đã duyệt...</p>}

        {data && (
          <div className="space-y-4 text-sm">
            <div>
              <div className="text-xs uppercase tracking-wider text-heritage-bronze font-semibold">
                Tài liệu gốc
              </div>
              <h3 className="text-lg font-semibold mt-1">{data.title}</h3>
              <p className="text-stone-600">{data.ownerOrg}</p>
            </div>

            <div className="rounded-lg bg-white border border-heritage-stone p-3">
              <div className="text-xs font-semibold text-stone-500">Vị trí trích dẫn ({data.locatorId})</div>
              <p className="font-medium mt-0.5">{data.locatorLabel}</p>
            </div>

            <div className="rounded-lg bg-heritage-stone/40 border border-heritage-stone p-4 leading-relaxed">
              “{data.excerpt}”
            </div>

            {data.canonicalUrl && (
              <a
                href={data.canonicalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-heritage-jade underline font-medium"
              >
                <span>Tham chiếu lưu trữ</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
