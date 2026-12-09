"use client";

import { useEffect, useState } from "react";

export default function AdminLearningPage() {
  const [translations, setTranslations] = useState<Array<{ id: string; title: string; targetLocale: string; status: string; stale: boolean }>>([]);
  const [quizzes, setQuizzes] = useState<Array<{ id: string; title: string; status: string }>>([]);

  useEffect(() => {
    Promise.all([fetch("/api/v1/admin/translations"), fetch("/api/v1/admin/quiz-revisions")]).then(async ([tRes, qRes]) => {
      if (tRes.ok) setTranslations(((await tRes.json()) as { data?: { items: typeof translations } }).data?.items ?? []);
      if (qRes.ok) setQuizzes(((await qRes.json()) as { data?: { items: typeof quizzes } }).data?.items ?? []);
    });
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold">Audio, Quiz & Bản dịch EN có kiểm tra stale (UI23)</h1>
      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-2 text-sm">
        <h2 className="font-semibold">Bản dịch đa thực thể TranslationRevision ({translations.length})</h2>
        <div className="divide-y divide-heritage-stone">
          {translations.map((tr) => (
            <div key={tr.id} className="py-2 flex justify-between">
              <span>[{tr.targetLocale}] {tr.title}</span>
              <span className={`text-xs font-semibold ${tr.stale ? "text-red-700" : "text-emerald-700"}`}>
                {tr.status} {tr.stale ? "· STALE (lệch hash gốc)" : "· Khớp hash gốc"}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-2 text-sm">
        <h2 className="font-semibold">Ngân hàng Quiz ({quizzes.length})</h2>
        {quizzes.map((q) => (
          <div key={q.id} className="flex justify-between">
            <span>{q.title}</span>
            <span className="text-xs font-semibold">{q.status}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
