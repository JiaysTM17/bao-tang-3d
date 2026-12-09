"use client";

import { useEffect, useState } from "react";

export default function AdminSourcesAndRightsPage() {
  const [sources, setSources] = useState<Array<{ id: string; title: string; ownerOrg: string; status: string }>>([]);
  const [rights, setRights] = useState<Array<{ id: string; evidenceKey: string; status: string; grants: Array<{ purpose: string; allowed: boolean }> }>>([]);
  const [srcTitle, setSrcTitle] = useState("");
  const [srcOrg, setSrcOrg] = useState("Bảo tàng Lịch sử Quốc gia");
  const [srcText, setSrcText] = useState("");
  const [rightsKey, setRightsKey] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const [sRes, rRes] = await Promise.all([fetch("/api/v1/admin/sources"), fetch("/api/v1/admin/rights")]);
    if (sRes.ok) setSources(((await sRes.json()) as { data?: { items: typeof sources } }).data?.items ?? []);
    if (rRes.ok) setRights(((await rRes.json()) as { data?: { items: typeof rights } }).data?.items ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function createSource(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/admin/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: srcTitle, ownerOrg: srcOrg, approvedText: srcText }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    if (res.ok) {
      setMsg("Đã thêm SourceRevision nháp mới (A28).");
      setSrcTitle("");
      setSrcText("");
      await refresh();
    } else {
      setMsg(json.error?.message ?? "Không thể thêm tư liệu");
    }
  }

  async function createRights(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/admin/rights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ evidenceKey: rightsKey }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    if (res.ok) {
      setMsg("Đã tạo hồ sơ bản quyền RightsRecord mới (A30).");
      setRightsKey("");
      await refresh();
    } else {
      setMsg(json.error?.message ?? "Không thể tạo hồ sơ bản quyền");
    }
  }

  async function approveRights(id: string) {
    const res = await fetch(`/api/v1/admin/rights/${id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision: "APPROVE" }),
    });
    setMsg(res.ok ? `Đã duyệt RightsRecord ${id} (A31).` : "Không thể duyệt hồ sơ bản quyền.");
    await refresh();
  }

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

      <form onSubmit={(e) => void createSource(e)} className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3 text-sm">
        <h2 className="font-semibold">+ Thêm tư liệu sử liệu mới (A28)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input required value={srcTitle} onChange={(e) => setSrcTitle(e.target.value)} placeholder="Nhan đề tài liệu / công trình khảo cổ" className="rounded-xl border border-stone-300 px-3 py-2" />
          <input required value={srcOrg} onChange={(e) => setSrcOrg(e.target.value)} placeholder="Đơn vị lưu trữ / Tác giả" className="rounded-xl border border-stone-300 px-3 py-2" />
        </div>
        <textarea required rows={2} value={srcText} onChange={(e) => setSrcText(e.target.value)} placeholder="Nội dung đoạn trích chuẩn cho RAG & Drawer trích dẫn..." className="w-full rounded-xl border border-stone-300 px-3 py-2" />
        <button type="submit" className="rounded-xl bg-heritage-jade text-white px-4 py-2 text-xs font-semibold min-h-[38px]">
          Lưu tư liệu nguồn
        </button>
      </form>

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Kho tư liệu đã lưu ({sources.length})</h2>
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

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h2 className="font-semibold">Hồ sơ bản quyền RightsRecord ({rights.length})</h2>
          <form onSubmit={(e) => void createRights(e)} className="flex gap-2 text-xs">
            <input required value={rightsKey} onChange={(e) => setRightsKey(e.target.value)} placeholder="rights/giay-phep-moi.pdf" className="rounded-xl border border-stone-300 px-3 py-1.5" />
            <button type="submit" className="rounded-xl bg-heritage-bronze text-white px-3 py-1.5 font-semibold">+ Thêm Rights (A30)</button>
          </form>
        </div>
        <div className="divide-y divide-heritage-stone text-sm">
          {rights.map((r) => (
            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium">{r.evidenceKey} ({r.status})</div>
                <div className="text-xs text-stone-600">
                  Grants: {r.grants.filter((g) => g.allowed).map((g) => g.purpose).join(", ") || "Đã thu hồi"}
                </div>
              </div>
              <div className="flex gap-2">
                {r.status !== "APPROVED" && (
                  <button
                    type="button"
                    onClick={() => void approveRights(r.id)}
                    className="rounded-lg bg-heritage-jade text-white px-3 py-1.5 text-xs font-semibold min-h-[36px]"
                  >
                    Duyệt (A31)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void revokeRights(r.id)}
                  className="rounded-lg border border-red-300 text-red-800 px-3 py-1.5 text-xs font-semibold min-h-[36px]"
                >
                  Thu hồi khẩn
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
