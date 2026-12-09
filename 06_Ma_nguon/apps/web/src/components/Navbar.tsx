"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Compass, Home, Layers, MessageSquareWarning, Scale, ShieldCheck } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Triển lãm", icon: Home },
  { href: "/hien-vat", label: "Hiện vật", icon: Layers },
  { href: "/trien-lam/di-san-viet-nam/tham-quan", label: "Phòng 3D", icon: Compass },
  { href: "/tour/hanh-trinh-di-san-6-diem", label: "Tour 6 điểm", icon: Compass },
  { href: "/so-sanh", label: "So sánh", icon: Scale },
  { href: "/da-luu", label: "Đã lưu", icon: Bookmark },
  { href: "/du-lieu-va-phan-hoi", label: "Dữ liệu & Báo sai", icon: MessageSquareWarning },
];

export function Navbar() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-heritage-stone bg-heritage-cream/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 font-semibold text-heritage-ink min-h-[44px]">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-heritage-jade text-white font-serif text-lg">
            3D
          </span>
          <div>
            <div className="text-base leading-tight">Bảo Tàng 3D</div>
            <div className="text-xs text-stone-600">Di sản Việt Nam · Chuẩn kiểm chứng</div>
          </div>
        </Link>

        <nav aria-label="Điều hướng chính" className="flex flex-wrap items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium min-h-[44px] transition-colors ${
                  active
                    ? "bg-heritage-jade text-white"
                    : "text-heritage-ink hover:bg-heritage-stone/70"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <Link
            href="/nhan-su/dang-nhap"
            className="inline-flex items-center gap-1.5 rounded-lg border border-heritage-bronze/50 px-3 py-2 text-sm font-medium text-heritage-bronze hover:bg-heritage-bronze hover:text-white min-h-[44px] transition-colors"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Quản trị</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
