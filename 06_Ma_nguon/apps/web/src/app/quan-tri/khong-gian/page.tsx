"use client";

import { useEffect, useState } from "react";

interface RoomItem {
  id: string;
  title: string;
  description: string;
  status: string;
  rowVersion: number;
}

interface TourItem {
  id: string;
  slug: string;
  title: string;
  learningObjective: string;
  estimatedDurationSeconds: number;
  status: string;
  rowVersion: number;
  steps: unknown[];
}

export default function AdminSpatialPage() {
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [tours, setTours] = useState<TourItem[]>([]);
  const [newRoomCode, setNewRoomCode] = useState("");
  const [newRoomTitle, setNewRoomTitle] = useState("");
  const [newTourTitle, setNewTourTitle] = useState("");
  const [newTourSlug, setNewTourSlug] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const [r1, r2] = await Promise.all([fetch("/api/v1/admin/rooms"), fetch("/api/v1/admin/tours")]);
    if (r1.ok) setRooms(((await r1.json()) as { data?: { items: RoomItem[] } }).data?.items ?? []);
    if (r2.ok) setTours(((await r2.json()) as { data?: { items: TourItem[] } }).data?.items ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function createRoom(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/admin/exhibitions/10000000-0000-4000-8000-000000000001/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stableCode: newRoomCode, title: newRoomTitle }),
    });
    if (res.ok) {
      setMsg(`Đã tạo phân khu ${newRoomCode} (A65).`);
      setNewRoomCode("");
      setNewRoomTitle("");
      await refresh();
    } else {
      setMsg("Không thể tạo phòng (kiểm tra quyền EDITOR/ADMIN).");
    }
  }

  async function createTour(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/admin/tours", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTourTitle, slug: newTourSlug }),
    });
    if (res.ok) {
      setMsg(`Đã tạo tuyến tham quan mới (A66).`);
      setNewTourTitle("");
      setNewTourSlug("");
      await refresh();
    } else {
      setMsg("Không thể tạo Tour mới.");
    }
  }

  async function saveTourTitle(tour: TourItem, updatedTitle: string) {
    const res = await fetch(`/api/v1/admin/tour-revisions/${tour.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: updatedTitle, expectedVersion: tour.rowVersion }),
    });
    setMsg(res.ok ? `Đã cập nhật Tour "${updatedTitle}".` : "Lỗi cập nhật TourRevision.");
    await refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Phòng 3D, Waypoint & Tour 6 điểm (UI18)</h1>
      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h2 className="font-semibold">Phân khu trưng bày ({rooms.length})</h2>
          <form onSubmit={(e) => void createRoom(e)} className="flex flex-wrap gap-2 text-xs">
            <input required value={newRoomCode} onChange={(e) => setNewRoomCode(e.target.value)} placeholder="Mã (K4)" className="rounded-xl border border-stone-300 px-3 py-1.5 w-24" />
            <input required value={newRoomTitle} onChange={(e) => setNewRoomTitle(e.target.value)} placeholder="Tên phân khu mới" className="rounded-xl border border-stone-300 px-3 py-1.5" />
            <button type="submit" className="rounded-xl bg-heritage-jade text-white px-3 py-1.5 font-semibold">+ Thêm phòng (A65)</button>
          </form>
        </div>
        <div className="divide-y divide-heritage-stone text-sm">
          {rooms.map((rm) => (
            <div key={rm.id} className="py-2.5 flex justify-between gap-3">
              <div>
                <div className="font-medium">{rm.title}</div>
                <div className="text-xs text-stone-500">{rm.description}</div>
              </div>
              <span className="text-xs font-semibold shrink-0">{rm.status}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h2 className="font-semibold">Tour tham quan ({tours.length})</h2>
          <form onSubmit={(e) => void createTour(e)} className="flex flex-wrap gap-2 text-xs">
            <input required value={newTourSlug} onChange={(e) => setNewTourSlug(e.target.value)} placeholder="slug-tour-moi" className="rounded-xl border border-stone-300 px-3 py-1.5" />
            <input required value={newTourTitle} onChange={(e) => setNewTourTitle(e.target.value)} placeholder="Tên Tour mới" className="rounded-xl border border-stone-300 px-3 py-1.5" />
            <button type="submit" className="rounded-xl bg-heritage-bronze text-white px-3 py-1.5 font-semibold">+ Tạo Tour (A66)</button>
          </form>
        </div>
        <div className="divide-y divide-heritage-stone text-sm">
          {tours.map((t) => (
            <div key={t.id} className="py-3 flex flex-wrap justify-between items-center gap-3">
              <div>
                <div className="font-medium">{t.title}</div>
                <div className="text-xs text-stone-600">
                  {t.steps.length} bước · {Math.round(t.estimatedDurationSeconds / 60)} phút · {t.status}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = window.prompt("Nhập tên mới cho Tour:", t.title);
                  if (next && next.trim()) void saveTourTitle(t, next.trim());
                }}
                className="rounded-lg border border-heritage-stone px-3 py-1.5 text-xs font-medium hover:bg-heritage-cream"
              >
                Đổi tên (PATCH)
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
