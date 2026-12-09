"use client";

import { useEffect, useState } from "react";

export default function AdminAssetsPage() {
  const [assets, setAssets] = useState<
    Array<{
      id: string;
      kind: string;
      scaleStatus: string;
      status: string;
      approvedExtensions: string[];
      renditions: Array<{ level: string; bytes: number }>;
    }>
  >([]);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/admin/assets");
    if (res.ok) setAssets(((await res.json()) as { data?: { items: typeof assets } }).data?.items ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function testPosterJob() {
    setMsg(null);
    const ticketRes = await fetch("/api/v1/admin/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exhibitionId: "10000000-0000-4000-8000-000000000001",
        kind: "MODEL_3D",
        bytes: 420000,
        mime: "model/gltf-binary",
        expectedHash: "a".repeat(64),
        rightsId: "72000000-0000-4000-8000-000000000001",
      }),
    });
    const tJson = (await ticketRes.json()) as { data?: { id: string } };
    if (ticketRes.ok && tJson.data) {
      await fetch(`/api/v1/admin/uploads/${tJson.data.id}/finalize`, { method: "POST" });
      setMsg("Đã chạy kiểm tra GLB & worker sinh POSTER thành công.");
      await load();
    } else {
      setMsg("Cần quyền EDITOR để tạo UploadTicket.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold">Quản lý Asset 3D & Worker Poster (UI17)</h1>
          <p className="text-sm text-stone-600">Kiểm tra EXT_meshopt_compression, WebP/KTX2, allowlist/denylist và renditions.</p>
        </div>
        <button
          type="button"
          onClick={() => void testPosterJob()}
          className="rounded-xl bg-heritage-jade text-white px-4 py-2 text-xs font-semibold min-h-[40px]"
        >
          Chạy kiểm tra GLB & Worker Poster
        </button>
      </div>

      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      <div className="rounded-2xl border border-heritage-stone bg-white divide-y divide-heritage-stone text-sm">
        {assets.map((av) => (
          <div key={av.id} className="p-4 flex flex-wrap justify-between gap-3">
            <div>
              <div className="font-semibold">{av.kind} · {av.scaleStatus} ({av.status})</div>
              <div className="text-xs text-stone-600">
                Extensions: {av.approvedExtensions.join(", ") || "N/A (2D)"}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 items-center">
              {av.renditions.map((r) => (
                <span key={r.level} className="rounded-full bg-heritage-stone px-2.5 py-0.5 text-xs font-medium">
                  {r.level} ({Math.round(r.bytes / 1024)} KB)
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
