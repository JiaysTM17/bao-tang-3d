"use client";

import { useEffect, useState } from "react";

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<Array<{ id: string; category: string; severity: string; state: string; text: string; fixRevisionId: string | null }>>([]);
  const [fixRevMap, setFixRevMap] = useState<Record<string, string>>({});

  async function refresh() {
    const res = await fetch("/api/v1/admin/feedback");
    if (res.ok) setItems(((await res.json()) as { data?: { items: typeof items } }).data?.items ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function updateState(id: string, state: "TRIAGED" | "IN_PROGRESS" | "RESOLVED") {
    const fixRevisionId = fixRevMap[id]?.trim() || undefined;
    await fetch(`/api/v1/admin/feedback/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state, fixRevisionId }),
    });
    await refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Xử lý báo sai nội dung F30 (UI22)</h1>
      <div className="rounded-2xl border border-heritage-stone bg-white divide-y divide-heritage-stone text-sm">
        {items.length === 0 ? (
          <div className="p-6 text-stone-500">Chưa có ticket báo sai nào.</div>
        ) : (
          items.map((fb) => (
            <div key={fb.id} className="p-4 space-y-3">
              <div className="flex flex-wrap justify-between items-start gap-4">
                <div>
                  <div className="font-semibold">{fb.id} · {fb.category} ({fb.severity}) — {fb.state}</div>
                  <p className="text-stone-700 mt-1">{fb.text}</p>
                  {fb.fixRevisionId && (
                    <div className="text-xs text-emerald-700 mt-1">Revision khắc phục: {fb.fixRevisionId}</div>
                  )}
                </div>
                {fb.state !== "RESOLVED" && (
                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      value={fixRevMap[fb.id] ?? ""}
                      onChange={(e) => setFixRevMap((m) => ({ ...m, [fb.id]: e.target.value }))}
                      placeholder="fixRevisionId (tuỳ chọn)"
                      className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs w-44"
                    />
                    <button
                      type="button"
                      onClick={() => void updateState(fb.id, "TRIAGED")}
                      className="rounded-lg border border-heritage-stone px-2.5 py-1.5 text-xs font-medium"
                    >
                      Phân loại (TRIAGED)
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateState(fb.id, "IN_PROGRESS")}
                      className="rounded-lg bg-heritage-bronze text-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      Đang sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateState(fb.id, "RESOLVED")}
                      className="rounded-lg bg-heritage-jade text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      Đánh dấu đã xử lý
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
