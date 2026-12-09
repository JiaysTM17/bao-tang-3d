import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bảo Tàng 3D — Không Gian Di Sản Lịch Sử & Văn Hóa Việt Nam",
  description:
    "Nền tảng bảo tàng số Web 3D tương tác, chế độ tương đương 2D chuẩn WCAG 2.2 AA và Trợ lý AI dẫn nguồn sử liệu kiểm chứng.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen flex flex-col bg-heritage-cream text-heritage-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-heritage-jade focus:text-white focus:px-4 focus:py-2 focus:rounded-lg"
        >
          Chuyển đến nội dung chính
        </a>
        <Navbar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
