"use client";

import { useEffect, useState } from "react";

interface StaffRow {
  id: string;
  email: string;
  name: string;
  twoFactorEnabled: boolean;
  disabledAt: string | null;
  roles: Array<{ role: string }>;
}

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("EDITOR");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const r = await fetch("/api/v1/admin/staff");
    if (!r.ok) {
      setErr("Chỉ tài khoản ADMIN mới có quyền xem & quản trị nhân sự.");
    } else {
      setStaff(((await r.json()) as { data?: { items: StaffRow[] } }).data?.items ?? []);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function inviteStaff(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setCreatedToken(null);
    const res = await fetch("/api/v1/admin/staff/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: inviteEmail.trim(),
        exhibitionId: "10000000-0000-4000-8000-000000000001",
        role: inviteRole,
        expiresInHours: 48,
      }),
    });
    const json = (await res.json()) as {
      data?: { inviteId: string; inviteToken: string };
      error?: { message: string };
    };
    if (!res.ok || !json.data) {
      setMsg(json.error?.message ?? "Không thể gửi lời mời (yêu cầu ADMIN + MFA)");
      return;
    }
    setCreatedToken(json.data.inviteToken);
    setMsg(`Đã tạo lời mời cho ${inviteEmail} (${inviteRole}).`);
    setInviteEmail("");
  }

  async function disableStaff(id: string) {
    setMsg(null);
    const res = await fetch(`/api/v1/admin/staff/${id}/access`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disabled: true }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    setMsg(res.ok ? `Đã khóa tài khoản nhân sự ${id} (A55).` : (json.error?.message ?? "Không thể khóa tài khoản"));
    await refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Nhân sự & Phân quyền (UI21)</h1>
      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}
      {createdToken && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 text-xs space-y-1">
          <div className="font-semibold text-emerald-950">Mã lời mời sử dụng 1 lần (inviteToken — chuyển cho nhân sự mở tại /nhan-su/dang-nhap):</div>
          <code className="block font-mono bg-white p-2 rounded border border-emerald-200 select-all">{createdToken}</code>
        </div>
      )}

      {err ? (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm">{err}</div>
      ) : (
        <div className="space-y-5">
          <form onSubmit={(e) => void inviteStaff(e)} className="rounded-2xl border border-heritage-stone bg-white p-5 flex flex-wrap gap-3 items-end text-sm">
            <div className="flex-1 min-w-[200px]">
              <label htmlFor="inv-email" className="block text-xs font-semibold mb-1">Email nhân sự mới</label>
              <input
                id="inv-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="curator.new@baotang3d.vn"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs min-h-[40px]"
              />
            </div>
            <div>
              <label htmlFor="inv-role" className="block text-xs font-semibold mb-1">Vai trò</label>
              <select
                id="inv-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs min-h-[40px]"
              >
                <option value="EDITOR">EDITOR (Biên tập)</option>
                <option value="REVIEWER">REVIEWER (Thẩm định)</option>
                <option value="PUBLISHER">PUBLISHER (Phát hành)</option>
                <option value="OPERATOR">OPERATOR (Vận hành)</option>
                <option value="ADMIN">ADMIN (Quản trị)</option>
              </select>
            </div>
            <button type="submit" className="rounded-xl bg-heritage-jade text-white px-4 py-2 text-xs font-semibold min-h-[40px]">
              + Mời nhân sự (A54)
            </button>
          </form>

          <div className="rounded-2xl border border-heritage-stone bg-white divide-y divide-heritage-stone text-sm">
            {staff.map((u) => (
              <div key={u.id} className="p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <div className="font-semibold">
                    {u.name} {u.disabledAt && <span className="text-xs text-red-700">(ĐÃ KHÓA)</span>}
                  </div>
                  <div className="text-xs text-stone-600">{u.email}</div>
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                  {u.roles.map((r, i) => (
                    <span key={i} className="rounded-full bg-heritage-jade/15 text-heritage-jade px-2.5 py-0.5 text-xs font-semibold">
                      {r.role}
                    </span>
                  ))}
                  <span className="text-xs text-stone-500">{u.twoFactorEnabled ? "2FA ON" : "2FA OFF"}</span>
                  {!u.disabledAt && (
                    <button
                      type="button"
                      onClick={() => void disableStaff(u.id)}
                      className="rounded-lg border border-red-300 text-red-800 px-2.5 py-1 text-xs font-semibold"
                    >
                      Khóa (A55)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
