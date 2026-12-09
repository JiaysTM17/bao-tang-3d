"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  CheckSquare,
  Compass,
  FileEdit,
  Languages,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  Users,
} from "lucide-react";

const CMS_LINKS = [
  { href: "/quan-tri", label: "Bảng việc (UI14)", icon: LayoutDashboard },
  { href: "/quan-tri/tu-lieu", label: "Nguồn & Quyền (UI16)", icon: BookOpen },
  { href: "/quan-tri/tai-nguyen", label: "Asset 3D (UI17)", icon: Box },
  { href: "/quan-tri/khong-gian", label: "Phòng & Tour (UI18)", icon: Compass },
  { href: "/quan-tri/phat-hanh", label: "Duyệt & Release (UI19)", icon: CheckSquare },
  { href: "/quan-tri/van-hanh", label: "Vận hành & Chi phí (UI20)", icon: Activity },
  { href: "/quan-tri/nhan-su", label: "Nhân sự (UI21)", icon: Users },
  { href: "/quan-tri/phan-hoi", label: "Xử lý báo sai (UI22)", icon: MessageSquareWarning },
  { href: "/quan-tri/hoc-tap", label: "Audio/Quiz/Dịch (UI23)", icon: Languages },
  { href: "/quan-tri/thong-ke", label: "Báo cáo (UI24)", icon: BarChart3 },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<{ user: { name: string; email: string }; roles: string[]; mfaVerified: boolean } | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    fetch("/api/v1/staff/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { data?: typeof me } | null) => {
        setMe(json?.data ?? null);
        setChecked(true);
      })
      .catch(() => setChecked(true));
  }, []);

  async function logout() {
    await fetch("/api/v1/staff/sessions/current", { method: "DELETE" });
    router.push("/nhan-su/dang-nhap");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
      <aside className="lg:col-span-3 space-y-4">
        <div className="rounded-2xl border border-heritage-stone bg-white p-4 space-y-3">
          {checked && !me ? (
            <div className="space-y-2 text-sm">
              <p className="font-semibold text-heritage-lacquer">Chưa đăng nhập CMS</p>
              <Link
                href="/nhan-su/dang-nhap"
                className="inline-flex w-full justify-center rounded-xl bg-heritage-jade text-white py-2 text-xs font-semibold min-h-[40px] items-center"
              >
                Đăng nhập nhân sự (UI13)
              </Link>
            </div>
          ) : (
            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-sm">{me?.user.name ?? "Đang tải..."}</div>
              <div className="text-stone-600">{me?.user.email}</div>
              <div className="flex flex-wrap gap-1 pt-1">
                {me?.roles.map((r) => (
                  <span key={r} className="rounded-full bg-heritage-jade/15 text-heritage-jade px-2 py-0.5 font-semibold">
                    {r}
                  </span>
                ))}
                {me?.mfaVerified && (
                  <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-semibold">
                    MFA OK
                  </span>
                )}
              </div>
              {me && (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mt-2 inline-flex items-center gap-1 text-heritage-lacquer underline font-medium"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>
          )}
        </div>

        <nav aria-label="Menu quản trị CMS" className="rounded-2xl border border-heritage-stone bg-white p-2 space-y-1">
          {CMS_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/quan-tri"
                ? pathname === "/quan-tri"
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium min-h-[40px] ${
                  active
                    ? "bg-heritage-jade text-white"
                    : "text-heritage-ink hover:bg-heritage-cream"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <Link
            href="/quan-tri/hien-vat/60000000-0000-4000-8000-000000000001"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-heritage-ink hover:bg-heritage-cream min-h-[40px]"
          >
            <FileEdit className="h-4 w-4 shrink-0" />
            <span>Biên tập HV01 (UI15)</span>
          </Link>
        </nav>
      </aside>

      <div className="lg:col-span-9">{children}</div>
    </div>
  );
}
