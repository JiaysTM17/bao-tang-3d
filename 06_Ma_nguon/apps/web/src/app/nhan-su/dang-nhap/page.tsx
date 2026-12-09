"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MailCheck, ShieldCheck, UserPlus } from "lucide-react";

type AuthTab = "login" | "invite" | "reset";

export default function StaffLoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<AuthTab>("login");
  const [email, setEmail] = useState("editor@baotang3d.vn");
  const [password, setPassword] = useState("Staff@Bt3d2026!");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("123456");

  // Tab 2: Accept Invitation (A19)
  const [inviteToken, setInviteToken] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [invitePassword, setInvitePassword] = useState("");

  // Tab 3: Password Reset (A16)
  const [resetEmail, setResetEmail] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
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

  async function handleAcceptInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await fetch("/api/v1/staff/invitations/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inviteToken: inviteToken.trim(),
        name: inviteName.trim(),
        password: invitePassword,
      }),
    });
    const json = (await res.json()) as {
      data?: { userId: string; role: string };
      error?: { message: string };
    };
    setBusy(false);
    if (!res.ok || !json.data) {
      setErrorMsg(json.error?.message ?? "Mã mời không hợp lệ hoặc đã hết hạn");
      return;
    }
    setInfoMsg(`Đã kích hoạt tài khoản nhân sự với vai trò ${json.data.role}. Hãy chuyển sang tab Đăng nhập.`);
    setTab("login");
  }

  async function handleResetRequest(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    await fetch("/api/v1/staff/password-resets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: resetEmail.trim() }),
    });
    setBusy(false);
    setInfoMsg("Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được ghi nhận (202 anti-enumeration).");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-6">
      <div className="rounded-2xl border border-heritage-stone bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-heritage-jade" />
          <div>
            <h1 className="text-xl font-serif font-bold">Cổng nhân sự CMS (UI13)</h1>
            <p className="text-xs text-stone-600">Better Auth Adapter · MFA & Lời mời nhân sự</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-xl bg-heritage-cream p-1 border border-heritage-stone text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 px-2 ${tab === "login" ? "bg-heritage-jade text-white" : "text-stone-700"}`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("invite");
              setChallengeId(null);
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 px-2 ${tab === "invite" ? "bg-heritage-jade text-white" : "text-stone-700"}`}
          >
            Nhận lời mời
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("reset");
              setChallengeId(null);
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 px-2 ${tab === "reset" ? "bg-heritage-jade text-white" : "text-stone-700"}`}
          >
            Đặt lại MK
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950">
            {infoMsg}
          </div>
        )}

        {tab === "login" && (!challengeId ? (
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
        ))}

        {tab === "invite" && (
          <form onSubmit={(e) => void handleAcceptInvite(e)} className="space-y-3.5">
            <div>
              <label htmlFor="invite-token" className="block text-xs font-semibold mb-1">Mã mời (inviteToken từ Admin UI21)</label>
              <input
                id="invite-token"
                required
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                placeholder="inv_..."
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm min-h-[44px]"
              />
            </div>
            <div>
              <label htmlFor="invite-name" className="block text-xs font-semibold mb-1">Họ tên hiển thị</label>
              <input
                id="invite-name"
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Nguyễn Văn A"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm min-h-[44px]"
              />
            </div>
            <div>
              <label htmlFor="invite-pw" className="block text-xs font-semibold mb-1">Mật khẩu mới (&ge; 8 ký tự)</label>
              <input
                id="invite-pw"
                type="password"
                minLength={8}
                required
                value={invitePassword}
                onChange={(e) => setInvitePassword(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-heritage-jade text-white py-2.5 text-sm font-semibold min-h-[44px]"
            >
              <UserPlus className="h-4 w-4" />
              <span>Kích hoạt tài khoản nhân sự (A19)</span>
            </button>
          </form>
        )}

        {tab === "reset" && (
          <form onSubmit={(e) => void handleResetRequest(e)} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold mb-1">Email nhân sự cần đặt lại mật khẩu</label>
              <input
                id="reset-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="editor@baotang3d.vn"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-heritage-bronze text-white py-2.5 text-sm font-semibold min-h-[44px]"
            >
              <MailCheck className="h-4 w-4" />
              <span>Gửi yêu cầu đặt lại mật khẩu (A16)</span>
            </button>
          </form>
        )}

        <div className="border-t border-heritage-stone pt-3 text-xs text-stone-600 space-y-1">
          <div className="font-semibold">Tài khoản thử nghiệm Seed (Dev):</div>
          <div>Editor: <code>editor@baotang3d.vn</code> · Reviewer: <code>reviewer@baotang3d.vn</code></div>
          <div>Publisher: <code>publisher@baotang3d.vn</code> · Admin: <code>admin@baotang3d.vn</code> (pass: <code>Admin@Bt3d2026!</code>)</div>
        </div>
      </div>
    </div>
  );
}
