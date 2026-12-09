"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";

export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("editor@baotang3d.vn");
  const [password, setPassword] = useState("Staff@Bt3d2026!");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("123456");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    const res = await fetch("/api/v1/staff/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = (await res.json()) as {
      data?: { mfaRequired: boolean; challengeId: string | null };
      error?: { message: string };
    };
    setBusy(false);
    if (!res.ok || !json.data) {
      setErrorMsg(json.error?.message ?? "Đăng nhập thất bại");
      return;
    }
    if (json.data.mfaRequired && json.data.challengeId) {
      setChallengeId(json.data.challengeId);
    } else {
      router.push("/quan-tri");
    }
  }

  async function handleMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeId) return;
    setBusy(true);
    setErrorMsg(null);
    const res = await fetch("/api/v1/staff/mfa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeId, code: mfaCode }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Mã MFA không hợp lệ");
      return;
    }
    router.push("/quan-tri");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-6">
      <div className="rounded-2xl border border-heritage-stone bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-heritage-jade" />
          <div>
            <h1 className="text-xl font-serif font-bold">Đăng nhập nhân sự CMS (UI13)</h1>
            <p className="text-xs text-stone-600">Adapter Better Auth · Phân quyền theo phạm vi triển lãm</p>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            {errorMsg}
          </div>
        )}

        {!challengeId ? (
          <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
            <div>
              <label htmlFor="staff-email" className="block text-xs font-semibold mb-1">Email công ty</label>
              <input
                id="staff-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>
            <div>
              <label htmlFor="staff-password" className="block text-xs font-semibold mb-1">Mật khẩu</label>
              <input
                id="staff-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-heritage-jade text-white py-2.5 text-sm font-semibold min-h-[44px]"
            >
              {busy ? "Đang xác thực..." : "Đăng nhập"}
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleMfa(e)} className="space-y-4">
            <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-xs">
              Tài khoản bật 2FA. Nhập mã TOTP (môi trường dev: <code>123456</code>).
            </div>
            <div>
              <label htmlFor="mfa-code" className="block text-xs font-semibold mb-1">Mã xác thực 6 số</label>
              <input
                id="mfa-code"
                type="text"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-heritage-bronze text-white py-2.5 text-sm font-semibold min-h-[44px]"
            >
              <KeyRound className="h-4 w-4" />
              <span>Xác nhận MFA & Vào CMS</span>
            </button>
          </form>
        )}

        <div className="border-t border-heritage-stone pt-3 text-xs text-stone-600 space-y-1">
          <div className="font-semibold">Tài khoản thử nghiệm Seed (Dev):</div>
          <div>Editor: <code>editor@baotang3d.vn</code> · Reviewer: <code>reviewer@baotang3d.vn</code></div>
          <div>Publisher: <code>publisher@baotang3d.vn</code> · Admin: <code>admin@baotang3d.vn</code></div>
        </div>
      </div>
    </div>
  );
}
