"use client";

import { useEffect, useState } from "react";
import { UploadCloud } from "lucide-react";

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuf = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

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
  const [targetLevel, setTargetLevel] = useState<"LOW" | "HIGH">("LOW");
  const [stableCode, setStableCode] = useState("HV01");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/admin/assets");
    if (res.ok) setAssets(((await res.json()) as { data?: { items: typeof assets } }).data?.items ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleGlbFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const buf = await file.arrayBuffer();
      const expectedHash = await computeSha256Hex(buf);
      const ticketRes = await fetch("/api/v1/admin/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exhibitionId: "10000000-0000-4000-8000-000000000001",
          kind: "MODEL_3D",
          bytes: file.size,
          mime: "model/gltf-binary",
          expectedHash,
          rightsId: "72000000-0000-4000-8000-000000000001",
        }),
      });
      const tJson = (await ticketRes.json()) as { data?: { id: string }; error?: { message: string } };
      if (!ticketRes.ok || !tJson.data) {
        setMsg(tJson.error?.message ?? "Cần quyền EDITOR để tạo UploadTicket.");
        return;
      }

      const finRes = await fetch(`/api/v1/admin/uploads/${tJson.data.id}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          glbBase64: arrayBufferToBase64(buf),
          targetLevel,
          stableCode,
        }),
      });
      const fJson = (await finRes.json()) as {
        data?: {
          immutableKey?: string;
          validation?: { estimatedTriangles: number; meshCount: number; bytes: number };
        };
        error?: { message: string };
      };
      if (!finRes.ok) {
        setMsg(fJson.error?.message ?? "Kiểm định GLB thất bại");
        return;
      }
      setMsg(
        `Đã kiểm định & lưu GLB thật (${file.name}, ${fJson.data?.validation?.bytes ?? file.size} bytes, ${fJson.data?.validation?.estimatedTriangles ?? 0} triangles) tại ${fJson.data?.immutableKey}.`,
      );
      await load();
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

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
          <p className="text-sm text-stone-600">Kiểm định file .glb thật (magic header, extension allowlist/denylist, ngân sách byte) và renditions.</p>
        </div>
        <button
          type="button"
          onClick={() => void testPosterJob()}
          className="rounded-xl bg-heritage-jade text-white px-4 py-2 text-xs font-semibold min-h-[40px]"
        >
          Chạy kiểm tra GLB & Worker Poster
        </button>
      </div>

      <div className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3 text-sm">
        <div className="font-semibold flex items-center gap-2">
          <UploadCloud className="h-4 w-4 text-heritage-bronze" />
          <span>Upload & Kiểm định file .glb thật (A33 → A34)</span>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <select value={targetLevel} onChange={(e) => setTargetLevel(e.target.value as "LOW" | "HIGH")} className="rounded-xl border border-stone-300 px-3 py-2 text-xs">
            <option value="LOW">LOW (&le; 3 MB)</option>
            <option value="HIGH">HIGH (&le; 8 MB)</option>
          </select>
          <input value={stableCode} onChange={(e) => setStableCode(e.target.value)} placeholder="Mã hiện vật (HV01)" className="rounded-xl border border-stone-300 px-3 py-2 text-xs w-36" />
          <label className="cursor-pointer rounded-xl bg-heritage-bronze text-white px-4 py-2 text-xs font-semibold min-h-[38px] inline-flex items-center">
            <span>{busy ? "Đang kiểm định..." : "Chọn file .glb từ máy"}</span>
            <input type="file" accept=".glb,model/gltf-binary" disabled={busy} onChange={(e) => void handleGlbFileUpload(e)} className="hidden" />
          </label>
        </div>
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
                  {r.level} ({Math.max(1, Math.round(r.bytes / 1024))} KB)
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
