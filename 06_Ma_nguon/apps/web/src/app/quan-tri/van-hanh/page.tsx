"use client";

import { useEffect, useState } from "react";

export default function AdminOperationsPage() {
  const [ops, setOps] = useState<{
    budgets: Array<{ id: string; periodKey: string; capUsd: number; actualUsd: number; reservedUsd: number }>;
    jobsCount: number;
    deletionJournals: Array<{ id: string; journalKey: string; expiresAt: string }>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/v1/admin/operations")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { data?: typeof ops } | null) => setOps(j?.data ?? null));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Vận hành, Ngân sách AI & DeletionJournal (UI20)</h1>
      {ops && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-2 text-sm">
            <h2 className="font-semibold">Ngân sách AI theo kỳ (BudgetPeriod)</h2>
            {ops.budgets.map((b) => (
              <div key={b.id} className="flex justify-between py-2 border-b border-heritage-stone">
                <span>Kỳ {b.periodKey}</span>
                <span>Đã dùng: ${b.actualUsd.toFixed(4)} / Trần: ${b.capUsd.toFixed(2)}</span>
              </div>
            ))}
          </section>
          <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-2 text-sm">
            <h2 className="font-semibold">DeletionJournal (≥ 28 ngày) & Background Jobs ({ops.jobsCount})</h2>
            {ops.deletionJournals.length === 0 ? (
              <p className="text-stone-500">Chưa có tombstone deletion journal nào trong kỳ.</p>
            ) : (
              ops.deletionJournals.map((d) => (
                <div key={d.id} className="text-xs font-mono">{d.journalKey} (hết hạn {d.expiresAt})</div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
