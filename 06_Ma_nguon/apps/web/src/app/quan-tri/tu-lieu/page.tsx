"use client";

import { useEffect, useState } from "react";

export default function AdminSourcesAndRightsPage() {
  const [sources, setSources] = useState<Array<{ id: string; title: string; ownerOrg: string; status: string }>>([]);
  const [rights, setRights] = useState<Array<{ id: string; evidenceKey: string; status: string; grants: Array<{ purpose: string; allowed: boolean }> }>>([]);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const [sRes, rRes] = await Promise.all([fetch("/api/v1/admin/sources"), fetch("/api/v1/admin/rights")]);
    if (sRes.ok) setSources(((await sRes.json()) as { data?: { items: typeof sources } }).data?.items ?? []);
    if (rRes.ok) setRights(((await rRes.json()) as { data?: { items: typeof rights } }).data?.items ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function revokeRights(id: string) {
    const res = await fetch(`/api/v1/admin/rights/${id}/revoke`, { method: "POST" });
    const json = (await res.json()) as { error?: { message: string } };
    if (res.ok) {
      setMsg(`Đã thu hồi quyền ${id} và tăng contentEpoch.`);
      await refresh();
    } else {
      setMsg(json.error?.message ?? "Cần quyền PUBLISHER/ADMIN (có MFA)");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Nguồn sử liệu & Giấy phép sử dụng (UI16)</h1>
      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Kho tư liệu đã kiểm duyệt ({sources.length})</h2>
        <div className="divide-y divide-heritage-stone text-sm">
          {sources.map((s) => (
            <div key={s.id} className="py-2.5 flex justify-between gap-4">
              <div>
                <div className="font-medium">{s.title}</div>
                <div className="text-xs text-stone-600">{s.ownerOrg}</div>
              </div>
              <span className="text-xs font-semibold">{s.status}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Hồ sơ bản quyền RightsRecord ({rights.length})</h2>
        <div className="divide-y divide-heritage-stone text-sm">
          {rights.slice(0, 6).map((r) => (
            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium">{r.evidenceKey} ({r.status})</div>
                <div className="text-xs text-stone-600">
                  Grants: {r.grants.filter((g) => g.allowed).map((g) => g.purpose).join(", ") || "Đã thu hồi"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void revokeRights(r.id)}
                className="rounded-lg border border-red-300 text-red-800 px-3 py-1.5 text-xs font-semibold min-h-[36px]"
              >
                Thu hồi khẩn
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
