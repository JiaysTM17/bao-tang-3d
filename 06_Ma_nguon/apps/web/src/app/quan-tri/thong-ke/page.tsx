"use client";

import { useEffect, useState } from "react";

export default function AdminAnalyticsPage() {
  const [stats, setStats] = useState<{ totalEvents: number; byEvent: Record<string, number>; note: string } | null>(null);

  useEffect(() => {
    fetch("/api/v1/admin/analytics")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { data?: typeof stats } | null) => setStats(j?.data ?? null));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Báo cáo trải nghiệm tổng hợp F31 (UI24)</h1>
      {stats && (
        <div className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-4 text-sm">
          <div className="text-xs text-stone-600">{stats.note}</div>
          <div className="text-2xl font-bold text-heritage-jade">Tổng lượt allowlist: {stats.totalEvents}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(stats.byEvent).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-heritage-cream border border-heritage-stone p-3">
                <div className="text-xs text-stone-600">{k}</div>
                <div className="text-lg font-bold">{v}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
