"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import {
  clearAllSavedArtifacts,
  loadSavedArtifacts,
  toggleSaveArtifact,
  type SavedArtifactItem,
} from "@/features/visitor/visitor-client";

export default function SavedArtifactsPage() {
  const [items, setItems] = useState<SavedArtifactItem[]>([]);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const res = loadSavedArtifacts();
    setItems(res.items);
    setLocked(res.locked);
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-serif font-bold">Hiện vật đã lưu trên thiết bị (UI11)</h1>
          <p className="text-sm text-stone-600 mt-1">
            Danh sách được lưu cục bộ trong trình duyệt, không đồng bộ lên máy chủ (P0).
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearAllSavedArtifacts();
              setItems([]);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 text-red-800 bg-red-50 px-4 py-2 text-sm font-medium min-h-[44px]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Xóa tất cả</span>
          </button>
        )}
      </div>

      {locked && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Trình duyệt đang chặn localStorage nên không thể lưu danh sách ngoại tuyến.
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-heritage-stone bg-white p-8 text-center space-y-3">
          <Bookmark className="h-8 w-8 mx-auto text-heritage-bronze" />
          <p className="text-sm text-stone-600">Bạn chưa lưu hiện vật nào.</p>
          <Link href="/hien-vat" className="inline-block rounded-xl bg-heritage-jade text-white px-4 py-2.5 text-sm font-medium">
            Khám phá 12 hiện vật
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-heritage-stone bg-white p-4 flex items-center justify-between gap-4"
            >
              <Link href={`/hien-vat/${item.slug}`} className="flex-1 hover:text-heritage-jade">
                <div className="text-xs font-bold text-heritage-bronze">{item.stableCode} · {item.zoneCode}</div>
                <div className="font-semibold">{item.title}</div>
              </Link>
              <button
                type="button"
                onClick={() => {
                  toggleSaveArtifact(item);
                  setItems(loadSavedArtifacts().items);
                }}
                className="rounded-lg border border-heritage-stone px-3 py-1.5 text-xs font-medium min-h-[40px]"
              >
                Bỏ lưu
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
