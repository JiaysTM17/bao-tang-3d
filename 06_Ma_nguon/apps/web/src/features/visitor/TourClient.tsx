"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Pause, Play } from "lucide-react";
import { AudioNarrationBar } from "./AudioNarrationBar";

export interface TourData {
  id: string;
  slug: string;
  title: string;
  learningObjective: string;
  estimatedDurationSeconds: number;
  steps: Array<{
    stepNo: number;
    artifactId: string;
    artifactSlug: string;
    stableCode: string;
    artifactTitle: string;
    fidelityType: string;
    scriptText: string;
  }>;
}

export function TourClient({ tour }: { tour: TourData }) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const step = tour.steps[idx]!;
  const progress = Math.round(((idx + 1) / tour.steps.length) * 100);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const targetTag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (targetTag === "input" || targetTag === "textarea" || targetTag === "select") return;
      if (e.key === "ArrowLeft") {
        setIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setIdx((i) => Math.min(tour.steps.length - 1, i + 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tour.steps.length]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-heritage-bronze">
          Tour có kịch bản đã duyệt (UI08) · {Math.round(tour.estimatedDurationSeconds / 60)} phút
        </div>
        <h1 className="text-2xl md:text-3xl font-serif font-bold">{tour.title}</h1>
        <p className="text-sm text-stone-700">
          <strong>Mục tiêu học tập:</strong> {tour.learningObjective}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-medium">
          <span>Điểm dừng {step.stepNo} / {tour.steps.length}</span>
          <span>{progress}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-heritage-stone overflow-hidden">
          <div className="h-full bg-heritage-jade transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Step Card */}
      <div className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-heritage-jade text-white px-3 py-1 text-xs font-bold">
            {step.stableCode} · {step.fidelityType}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-heritage-stone px-3 py-1.5 text-xs font-medium min-h-[38px]"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? "Tiếp tục" : "Tạm dừng"}</span>
          </button>
        </div>

        <h2 className="text-xl font-serif font-bold">{step.artifactTitle}</h2>
        <AudioNarrationBar scriptText={step.scriptText} label={`Thuyết minh Điểm ${step.stepNo}`} />
        <div className="rounded-xl bg-heritage-cream border border-heritage-stone p-4 text-sm leading-relaxed">
          {step.scriptText}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            href={`/hien-vat/${step.artifactSlug}`}
            className="text-sm font-semibold text-heritage-jade underline"
          >
            Mở mô hình 3D & Hỏi AI về hiện vật này →
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-heritage-stone px-4 py-2 text-sm font-medium disabled:opacity-40 min-h-[44px]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Trước</span>
            </button>
            {idx < tour.steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setIdx((i) => Math.min(tour.steps.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-heritage-jade text-white px-4 py-2 text-sm font-medium min-h-[44px]"
              >
                <span>Điểm tiếp theo</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href={`/tour/${tour.slug}/on-tap`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-heritage-bronze text-white px-4 py-2 text-sm font-medium min-h-[44px]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Làm Quiz ôn tập (UI09)</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Step selector list */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {tour.steps.map((s, sIdx) => (
          <button
            key={s.stepNo}
            type="button"
            onClick={() => setIdx(sIdx)}
            className={`text-left rounded-xl border p-3 text-xs min-h-[56px] ${
              sIdx === idx
                ? "border-heritage-jade bg-heritage-jade/10 font-semibold"
                : "border-heritage-stone bg-white hover:bg-heritage-cream"
            }`}
          >
            <div className="text-heritage-bronze font-bold">Điểm {s.stepNo}: {s.stableCode}</div>
            <div className="line-clamp-1 mt-0.5">{s.artifactTitle}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
