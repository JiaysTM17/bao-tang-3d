"use client";

import { useEffect, useState } from "react";

export default function AdminSpatialPage() {
  const [rooms, setRooms] = useState<Array<{ id: string; title: string; status: string }>>([]);
  const [tours, setTours] = useState<Array<{ id: string; title: string; estimatedDurationSeconds: number; steps: unknown[] }>>([]);

  useEffect(() => {
    Promise.all([fetch("/api/v1/admin/rooms"), fetch("/api/v1/admin/tours")]).then(async ([r1, r2]) => {
      if (r1.ok) setRooms(((await r1.json()) as { data?: { items: typeof rooms } }).data?.items ?? []);
      if (r2.ok) setTours(((await r2.json()) as { data?: { items: typeof tours } }).data?.items ?? []);
    });
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Phòng 3D, Waypoint & Tour 6 điểm (UI18)</h1>
      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Phân khu trưng bày ({rooms.length})</h2>
        <div className="divide-y divide-heritage-stone text-sm">
          {rooms.map((rm) => (
            <div key={rm.id} className="py-2.5 flex justify-between">
              <span className="font-medium">{rm.title}</span>
              <span className="text-xs font-semibold">{rm.status}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
        <h2 className="font-semibold">Tour tham quan ({tours.length})</h2>
        {tours.map((t) => (
          <div key={t.id} className="text-sm flex justify-between">
            <span>{t.title}</span>
            <span className="text-xs text-stone-600">{t.steps.length} bước · {Math.round(t.estimatedDurationSeconds / 60)} phút</span>
          </div>
        ))}
      </section>
    </div>
  );
}
