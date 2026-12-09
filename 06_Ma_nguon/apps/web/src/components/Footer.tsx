import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-heritage-stone bg-stone-100/70 py-8 mt-12">
      <div className="mx-auto max-w-7xl px-4 flex flex-col md:flex-row justify-between gap-4 text-sm text-stone-600">
        <div>
          <p className="font-semibold text-heritage-ink">Bảo Tàng 3D — Dự án Công ty (v3.0)</p>
          <p>Hồ sơ hiển thị theo Release đã duyệt · Hỗ trợ 2D Parity (WCAG 2.2 AA) & Trợ lý AI có nguồn.</p>
        </div>
        <div className="flex flex-wrap gap-4 items-center">
          <Link href="/du-lieu-va-phan-hoi" className="underline hover:text-heritage-jade">
            Quyền riêng tư & Xóa phiên
          </Link>
          <Link href="/tour/hanh-trinh-di-san-6-diem/on-tap" className="underline hover:text-heritage-jade">
            Quiz ôn tập
          </Link>
          <Link href="/quan-tri" className="underline hover:text-heritage-jade">
            Cổng nhân sự CMS
          </Link>
        </div>
      </div>
    </footer>
  );
}
