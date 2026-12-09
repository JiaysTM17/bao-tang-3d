"use client";

import { useEffect, useState } from "react";
import { FileText, Pause, Play, Square, Volume2 } from "lucide-react";

export function AudioNarrationBar({
  scriptText,
  locale = "vi",
  label = "Thuyết minh âm thanh (F25)",
}: {
  scriptText: string;
  locale?: "vi" | "en";
  label?: string;
}) {
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);

  useEffect(() => {
    setSpeechSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [scriptText]);

  function handlePlayOrResume() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setShowTranscript(true);
      return;
    }
    const synth = window.speechSynthesis;
    if (speaking && paused) {
      synth.resume();
      setPaused(false);
      return;
    }
    if (speaking && !paused) {
      synth.pause();
      setPaused(true);
      return;
    }
    synth.cancel();
    const utt = new SpeechSynthesisUtterance(scriptText);
    utt.lang = locale === "en" ? "en-US" : "vi-VN";
    utt.rate = 0.96;
    utt.onend = () => {
      setSpeaking(false);
      setPaused(false);
    };
    utt.onerror = () => {
      setSpeaking(false);
      setPaused(false);
    };
    setSpeaking(true);
    setPaused(false);
    synth.speak(utt);
  }

  function handleStop() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setPaused(false);
  }

  return (
    <div className="rounded-xl border border-heritage-stone bg-heritage-cream/70 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-heritage-ink">
          <Volume2 className="h-4 w-4 text-heritage-jade" />
          <span>{label}</span>
          {!speechSupported && (
            <span className="text-stone-500 font-normal">(Chỉ hiển thị kịch bản chữ)</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePlayOrResume}
            className="inline-flex items-center gap-1.5 rounded-lg bg-heritage-jade text-white px-3 py-1.5 text-xs font-medium min-h-[36px]"
          >
            {speaking && !paused ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{speaking && !paused ? "Tạm dừng" : paused ? "Nghe tiếp" : "Phát thuyết minh"}</span>
          </button>
          {speaking && (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1 rounded-lg border border-heritage-stone bg-white px-2.5 py-1.5 text-xs font-medium min-h-[36px]"
            >
              <Square className="h-3 w-3" />
              <span>Dừng</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-heritage-stone bg-white px-3 py-1.5 text-xs font-medium min-h-[36px]"
          >
            <FileText className="h-3.5 w-3.5 text-heritage-bronze" />
            <span>{showTranscript ? "Ẩn kịch bản" : "Xem kịch bản chữ"}</span>
          </button>
        </div>
      </div>

      {showTranscript && (
        <div className="rounded-lg bg-white border border-heritage-stone p-3 text-xs leading-relaxed text-stone-800">
          {scriptText}
        </div>
      )}
    </div>
  );
}
