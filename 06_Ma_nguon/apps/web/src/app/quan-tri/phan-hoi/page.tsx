"use client";

import { useEffect, useState } from "react";

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<Array<{ id: string; category: string; severity: string; state: string; text: string }>>([]);

  async function refresh() {
    const res = await fetch("/api/v1/admin/feedback");
    if (res.ok) setItems(((await res.json()) as { data?: { items: typeof items } }).data?.items ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function resolve(id: string) {
    await fetch(`/api/v1/admin/feedback/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: "RESOLVED" }),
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
            <div key={fb.id} className="p-4 flex justify-between items-center gap-4">
              <div>
                <div className="font-semibold">{fb.id} · {fb.category} ({fb.severity}) — {fb.state}</div>
                <p className="text-stone-700 mt-1">{fb.text}</p>
              </div>
              {fb.state !== "RESOLVED" && (
                <button
                  type="button"
                  onClick={() => void resolve(fb.id)}
                  className="rounded-lg bg-heritage-jade text-white px-3 py-1.5 text-xs font-semibold shrink-0"
                >
                  Đánh dấu đã xử lý
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
