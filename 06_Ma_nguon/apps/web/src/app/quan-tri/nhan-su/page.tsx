"use client";

import { useEffect, useState } from "react";

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<Array<{ id: string; email: string; name: string; twoFactorEnabled: boolean; roles: Array<{ role: string }> }>>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/admin/staff").then(async (r) => {
      if (!r.ok) setErr("Chỉ tài khoản ADMIN mới có quyền xem danh sách nhân sự.");
      else setStaff(((await r.json()) as { data?: { items: typeof staff } }).data?.items ?? []);
    });
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Nhân sự & Phân quyền (UI21)</h1>
      {err ? (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm">{err}</div>
      ) : (
        <div className="rounded-2xl border border-heritage-stone bg-white divide-y divide-heritage-stone text-sm">
          {staff.map((u) => (
            <div key={u.id} className="p-4 flex justify-between items-center">
              <div>
                <div className="font-semibold">{u.name}</div>
                <div className="text-xs text-stone-600">{u.email}</div>
              </div>
              <div className="flex gap-2 items-center">
                {u.roles.map((r, i) => (
                  <span key={i} className="rounded-full bg-heritage-jade/15 text-heritage-jade px-2.5 py-0.5 text-xs font-semibold">
                    {r.role}
                  </span>
                ))}
                <span className="text-xs text-stone-500">{u.twoFactorEnabled ? "2FA ON" : "2FA OFF"}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
