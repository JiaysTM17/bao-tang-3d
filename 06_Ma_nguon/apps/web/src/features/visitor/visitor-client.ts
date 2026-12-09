"use client";

export function getCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1] ?? "") : null;
}

export async function ensureVisitorSession(): Promise<string> {
  const existing = getCookieValue("bt3d_csrf");
  if (existing) return existing;
  const res = await fetch("/api/v1/visitor-sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ noticeVersion: "v3.0" }),
  });
  const json = (await res.json()) as { data?: { csrfToken?: string } };
  return json.data?.csrfToken ?? getCookieValue("bt3d_csrf") ?? "";
}

export async function visitorMutate<T>(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body: unknown,
): Promise<{ ok: boolean; status: number; data?: T; error?: { code: string; message: string } }> {
  const csrf = await ensureVisitorSession();
  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf,
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: { code: string; message: string };
  };
  return { ok: res.ok, status: res.status, data: json.data, error: json.error };
}

export interface SavedArtifactItem {
  id: string;
  slug: string;
  stableCode: string;
  title: string;
  zoneCode: string;
  savedAt: string;
}

const STORAGE_KEY = "bt3d_saved_artifacts_v1";

export function loadSavedArtifacts(): { items: SavedArtifactItem[]; locked: boolean } {
  if (typeof window === "undefined") return { items: [], locked: false };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return { items: raw ? (JSON.parse(raw) as SavedArtifactItem[]) : [], locked: false };
  } catch {
    return { items: [], locked: true };
  }
}

export function toggleSaveArtifact(item: SavedArtifactItem): { saved: boolean; locked: boolean } {
  if (typeof window === "undefined") return { saved: false, locked: false };
  try {
    const { items } = loadSavedArtifacts();
    const exists = items.some((i) => i.id === item.id);
    const next = exists ? items.filter((i) => i.id !== item.id) : [item, ...items];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: !exists, locked: false };
  } catch {
    return { saved: false, locked: true };
  }
}

export function clearAllSavedArtifacts(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage locked
  }
}
