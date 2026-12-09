"use client";

import { useEffect, useState } from "react";

interface BudgetRow {
  id: string;
  periodKey: string;
  capUsd: number;
  actualUsd: number;
  reservedUsd: number;
  rowVersion: number;
}

interface JobRow {
  id: string;
  businessKey: string;
  kind: string;
  state: string;
  attempt: number;
  errorCode: string | null;
}

export default function AdminOperationsPage() {
  const [ops, setOps] = useState<{
    budgets: BudgetRow[];
    jobsCount: number;
    deletionJournals: Array<{ id: string; journalKey: string; expiresAt: string }>;
  } | null>(null);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [capInput, setCapInput] = useState<string>("");
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const [oRes, jRes] = await Promise.all([fetch("/api/v1/admin/operations"), fetch("/api/v1/admin/jobs")]);
    if (oRes.ok) {
      const oJson = (await oRes.json()) as { data?: typeof ops };
      setOps(oJson.data ?? null);
      if (oJson.data?.budgets[0] && !capInput) {
        setCapInput(String(oJson.data.budgets[0].capUsd));
      }
    }
    if (jRes.ok) {
      const jJson = (await jRes.json()) as { data?: { items: JobRow[] } };
      setJobs(jJson.data?.items ?? []);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateCap(b: BudgetRow) {
    setMsg(null);
    const val = Number(capInput);
    if (!Number.isFinite(val) || val < 0) return;
    const res = await fetch(`/api/v1/admin/budgets/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ capUsd: val, expectedVersion: b.rowVersion }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    setMsg(res.ok ? `Đã cập nhật trần ngân sách AI kỳ ${b.periodKey} thành $${val.toFixed(2)}.` : (json.error?.message ?? "Cần quyền ADMIN có MFA"));
    await refresh();
  }

  async function retryJob(id: string) {
    const res = await fetch(`/api/v1/admin/jobs/${id}/retry`, { method: "POST" });
    setMsg(res.ok ? `Đã đưa Job ${id} vào lại hàng đợi (QUEUED).` : "Không thể retry job.");
    await refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Vận hành, Ngân sách AI & DeletionJournal (UI20)</h1>
      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      {ops && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3 text-sm">
            <h2 className="font-semibold">Ngân sách AI theo kỳ (BudgetPeriod)</h2>
            {ops.budgets.map((b) => (
              <div key={b.id} className="flex flex-wrap justify-between items-center gap-3 py-2 border-b border-heritage-stone">
                <div>
                  <span className="font-medium">Kỳ {b.periodKey}</span>
                  <div className="text-xs text-stone-600">
                    Đã dùng: ${b.actualUsd.toFixed(4)} / Trần hiện tại: ${b.capUsd.toFixed(2)} (v{b.rowVersion})
                  </div>
                </div>
                <div className="flex gap-2 items-center">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={capInput}
                    onChange={(e) => setCapInput(e.target.value)}
                    aria-label="Mức trần USD mới"
                    className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs w-24"
                  />
                  <button
                    type="button"
                    onClick={() => void updateCap(b)}
                    className="rounded-lg bg-heritage-jade text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    Lưu trần (A94)
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-2 text-sm">
            <h2 className="font-semibold">Hàng đợi Background Jobs ({jobs.length})</h2>
            {jobs.length === 0 ? (
              <p className="text-stone-500">Chưa có background job nào được ghi nhận.</p>
            ) : (
              <div className="divide-y divide-heritage-stone">
                {jobs.slice(-10).reverse().map((j) => (
                  <div key={j.id} className="py-2 flex flex-wrap justify-between items-center gap-2 text-xs">
                    <div>
                      <span className="font-semibold">{j.kind}</span> · <span className="font-mono">{j.businessKey}</span> · attempt #{j.attempt}
                      {j.errorCode && <span className="text-red-700 ml-2">[{j.errorCode}]</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{j.state}</span>
                      {(j.state === "FAILED" || j.state === "DEAD") && (
                        <button
                          type="button"
                          onClick={() => void retryJob(j.id)}
                          className="rounded-lg border border-heritage-bronze text-heritage-bronze px-2.5 py-1 font-semibold"
                        >
                          Thử lại (A51)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-2 text-sm">
            <h2 className="font-semibold">DeletionJournal (&ge; 28 ngày)</h2>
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
