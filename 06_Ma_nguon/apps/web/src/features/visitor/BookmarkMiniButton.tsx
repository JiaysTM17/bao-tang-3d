"use client";

import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import { loadSavedArtifacts, toggleSaveArtifact } from "./visitor-client";

export function BookmarkMiniButton({
  item,
}: {
  item: {
    id: string;
    slug: string;
    stableCode: string;
    title: string;
    zoneCode: string;
  };
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(loadSavedArtifacts().items.some((a) => a.id === item.id));
  }, [item.id]);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const res = toggleSaveArtifact({
          ...item,
          savedAt: new Date().toISOString(),
        });
        if (!res.locked) setSaved(res.saved);
      }}
      aria-label={saved ? `Bỏ lưu ${item.stableCode}` : `Lưu ${item.stableCode}`}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
        saved
          ? "bg-heritage-bronze text-white border-heritage-bronze"
          : "bg-white/90 text-heritage-ink border-heritage-stone hover:bg-heritage-stone/60"
      }`}
    >
      <Bookmark className="h-3 w-3" />
      <span>{saved ? "Đã lưu" : "Lưu"}</span>
    </button>
  );
}
