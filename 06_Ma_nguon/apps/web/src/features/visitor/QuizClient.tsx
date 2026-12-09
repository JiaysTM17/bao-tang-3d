"use client";

import { useState } from "react";
import { CheckCircle2, HelpCircle } from "lucide-react";
import { visitorMutate } from "./visitor-client";

export interface QuizPublicData {
  id: string;
  title: string;
  questions: Array<{
    id: string;
    prompt: string;
    questionType: "SINGLE" | "MULTI";
    scoringMode: "EXACT_SET";
    options: Array<{ id: string; text: string }>;
  }>;
}

interface GradeResult {
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  breakdown: Array<{ questionId: string; correct: boolean }>;
  explanations: Array<{ questionId: string; explanation: string }>;
}

export function QuizClient({ quiz }: { quiz: QuizPublicData }) {
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<GradeResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleOption(questionId: string, optionId: string, type: "SINGLE" | "MULTI") {
    setAnswers((prev) => {
      const curr = prev[questionId] ?? [];
      if (type === "SINGLE") {
        return { ...prev, [questionId]: [optionId] };
      }
      const next = curr.includes(optionId)
        ? curr.filter((x) => x !== optionId)
        : [...curr, optionId];
      return { ...prev, [questionId]: next };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await visitorMutate<GradeResult>(`/api/v1/quizzes/${quiz.id}/attempts`, "POST", {
      quizRevisionId: quiz.id,
      idempotencyKey: `qz_${Date.now()}`,
      answers: quiz.questions.map((q) => ({
        questionId: q.id,
        selectedOptionIds: answers[q.id] ?? [],
      })),
    });
    if (res.ok && res.data) {
      setResult(res.data);
    }
    setSubmitting(false);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold uppercase text-heritage-bronze">
          Quiz tự luyện (UI09) · Chấm điểm EXACT_SET ở server
        </div>
        <h1 className="text-2xl font-serif font-bold mt-1">{quiz.title}</h1>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        {quiz.questions.map((q, idx) => {
          const itemRes = result?.breakdown.find((b) => b.questionId === q.id);
          const exp = result?.explanations.find((e) => e.questionId === q.id);
          return (
            <fieldset key={q.id} className="rounded-2xl border border-heritage-stone bg-white p-5 space-y-3">
              <legend className="font-semibold text-base flex items-start gap-2">
                <HelpCircle className="h-5 w-5 text-heritage-jade shrink-0 mt-0.5" />
                <span>
                  Câu {idx + 1} ({q.questionType === "SINGLE" ? "Chọn 1" : "Chọn nhiều"}): {q.prompt}
                </span>
              </legend>

              <div className="space-y-2 pt-1">
                {q.options.map((opt) => {
                  const checked = (answers[q.id] ?? []).includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-sm cursor-pointer min-h-[44px] ${
                        checked
                          ? "border-heritage-jade bg-heritage-jade/10 font-medium"
                          : "border-heritage-stone hover:bg-heritage-cream"
                      }`}
                    >
                      <input
                        type={q.questionType === "SINGLE" ? "radio" : "checkbox"}
                        name={q.id}
                        checked={checked}
                        onChange={() => toggleOption(q.id, opt.id, q.questionType)}
                      />
                      <span>{opt.text}</span>
                    </label>
                  );
                })}
              </div>

              {itemRes && (
                <div
                  className={`rounded-xl p-3 text-sm ${
                    itemRes.correct ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"
                  }`}
                >
                  <strong>{itemRes.correct ? "Chính xác!" : "Chưa đúng."}</strong> {exp?.explanation}
                </div>
              )}
            </fieldset>
          );
        })}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-heritage-jade text-white px-6 py-3 text-sm font-semibold min-h-[48px]"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{submitting ? "Đang chấm bài..." : "Nộp bài ôn tập"}</span>
        </button>
      </form>

      {result && (
        <div className="rounded-2xl border border-heritage-jade bg-emerald-50/70 p-5">
          <div className="text-lg font-bold text-heritage-jade">
            Kết quả: {result.correctCount} / {result.totalQuestions} câu đúng ({result.scorePercent}%)
          </div>
        </div>
      )}
    </div>
  );
}
