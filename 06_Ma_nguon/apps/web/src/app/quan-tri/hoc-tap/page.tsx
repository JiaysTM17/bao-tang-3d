"use client";

import { useEffect, useState } from "react";

interface TranslationRow {
  id: string;
  subjectId: string;
  baseRevisionId: string;
  title: string;
  targetLocale: string;
  status: string;
  stale: boolean;
  rowVersion: number;
}

export default function AdminLearningPage() {
  const [translations, setTranslations] = useState<TranslationRow[]>([]);
  const [quizzes, setQuizzes] = useState<Array<{ id: string; title: string; status: string }>>([]);
  const [artifacts, setArtifacts] = useState<Array<{ id: string; stableCode: string; latestRevision: { id: string; contentHash: string; title: string } | null }>>([]);

  const [selectedArtId, setSelectedArtId] = useState("");
  const [enTitle, setEnTitle] = useState("");
  const [enSummary, setEnSummary] = useState("");
  const [quizTitle, setQuizTitle] = useState("");
  const [quizPrompt, setQuizPrompt] = useState("");
  const [audioText, setAudioText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const [tRes, qRes, aRes] = await Promise.all([
      fetch("/api/v1/admin/translations"),
      fetch("/api/v1/admin/quiz-revisions"),
      fetch("/api/v1/admin/artifacts"),
    ]);
    if (tRes.ok) setTranslations(((await tRes.json()) as { data?: { items: TranslationRow[] } }).data?.items ?? []);
    if (qRes.ok) setQuizzes(((await qRes.json()) as { data?: { items: typeof quizzes } }).data?.items ?? []);
    if (aRes.ok) {
      const items = ((await aRes.json()) as { data?: { items: typeof artifacts } }).data?.items ?? [];
      setArtifacts(items);
      if (items[0] && !selectedArtId) setSelectedArtId(items[0].id);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createTranslation(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const art = artifacts.find((a) => a.id === selectedArtId);
    if (!art?.latestRevision) return;
    const res = await fetch("/api/v1/admin/translations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: art.id,
        baseRevisionId: art.latestRevision.id,
        baseContentHash: art.latestRevision.contentHash,
        title: enTitle,
        summary: enSummary || enTitle,
        body: enSummary || enTitle,
      }),
    });
    setMsg(res.ok ? `Đã tạo bản dịch EN cho ${art.stableCode} (A67).` : "Lỗi tạo bản dịch EN");
    setEnTitle("");
    setEnSummary("");
    await refresh();
  }

  async function syncStaleTranslation(tr: TranslationRow) {
    const art = artifacts.find((a) => a.id === tr.subjectId || a.latestRevision?.id === tr.baseRevisionId);
    if (!art?.latestRevision) return;
    const res = await fetch(`/api/v1/admin/translations/${tr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseContentHash: art.latestRevision.contentHash,
        expectedVersion: tr.rowVersion,
      }),
    });
    setMsg(res.ok ? `Đã đồng bộ hash gốc cho "${tr.title}" (A93).` : "Xung đột phiên bản khi đồng bộ bản dịch.");
    await refresh();
  }

  async function createQuiz(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/quiz-revisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: quizTitle, prompt: quizPrompt }),
    });
    setMsg(res.ok ? `Đã tạo QuizRevision mới (A72).` : "Lỗi tạo Quiz mới");
    setQuizTitle("");
    setQuizPrompt("");
    await refresh();
  }

  async function createAudio(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/audio-revisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: audioText, locale: "vi" }),
    });
    setMsg(res.ok ? `Đã tạo kịch bản & AudioRevision mới (A71).` : "Lỗi tạo Audio");
    setAudioText("");
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Audio, Quiz & Bản dịch EN có kiểm tra stale (UI23)</h1>
      {msg && <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-3 text-sm">{msg}</div>}

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-4 text-sm">
        <h2 className="font-semibold">Bản dịch đa thực thể TranslationRevision ({translations.length})</h2>
        <form onSubmit={(e) => void createTranslation(e)} className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
          <select value={selectedArtId} onChange={(e) => setSelectedArtId(e.target.value)} className="rounded-xl border border-stone-300 px-3 py-2">
            {artifacts.map((a) => (
              <option key={a.id} value={a.id}>{a.stableCode} — {a.latestRevision?.title ?? "N/A"}</option>
            ))}
          </select>
          <input required value={enTitle} onChange={(e) => setEnTitle(e.target.value)} placeholder="English Title" className="rounded-xl border border-stone-300 px-3 py-2" />
          <input value={enSummary} onChange={(e) => setEnSummary(e.target.value)} placeholder="English Summary" className="rounded-xl border border-stone-300 px-3 py-2" />
          <button type="submit" className="rounded-xl bg-heritage-jade text-white px-3 py-2 font-semibold">+ Thêm bản dịch EN (A67)</button>
        </form>
        <div className="divide-y divide-heritage-stone">
          {translations.map((tr) => (
            <div key={tr.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2">
              <span>[{tr.targetLocale}] {tr.title}</span>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold ${tr.stale ? "text-red-700" : "text-emerald-700"}`}>
                  {tr.status} {tr.stale ? "· STALE (lệch hash gốc)" : "· Khớp hash gốc"}
                </span>
                {tr.stale && (
                  <button
                    type="button"
                    onClick={() => void syncStaleTranslation(tr)}
                    className="rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-950"
                  >
                    Đồng bộ hash (A93)
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3 text-sm">
        <h2 className="font-semibold">Ngân hàng Quiz ({quizzes.length})</h2>
        <form onSubmit={(e) => void createQuiz(e)} className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
          <input required value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} placeholder="Tên bộ Quiz mới" className="rounded-xl border border-stone-300 px-3 py-2" />
          <input required value={quizPrompt} onChange={(e) => setQuizPrompt(e.target.value)} placeholder="Câu hỏi mẫu đầu tiên" className="rounded-xl border border-stone-300 px-3 py-2" />
          <button type="submit" className="rounded-xl bg-heritage-bronze text-white px-3 py-2 font-semibold">+ Tạo QuizRevision (A72)</button>
        </form>
        {quizzes.map((q) => (
          <div key={q.id} className="flex justify-between py-1 border-b border-heritage-stone/40">
            <span>{q.title}</span>
            <span className="text-xs font-semibold">{q.status}</span>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3 text-sm">
        <h2 className="font-semibold">+ Tạo Kịch bản & Audio Thuyết minh mới (A71)</h2>
        <form onSubmit={(e) => void createAudio(e)} className="flex flex-col sm:flex-row gap-2 text-xs">
          <input required value={audioText} onChange={(e) => setAudioText(e.target.value)} placeholder="Nội dung lời bình F25 đã kiểm chứng sử liệu..." className="flex-1 rounded-xl border border-stone-300 px-3 py-2" />
          <button type="submit" className="rounded-xl bg-heritage-jade text-white px-4 py-2 font-semibold">Lưu AudioRevision</button>
        </form>
      </section>
    </div>
  );
}
