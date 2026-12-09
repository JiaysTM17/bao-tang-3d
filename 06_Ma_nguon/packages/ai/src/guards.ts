import { AIStructuredOutputSchema, type AIStructuredOutput } from "@bt3d/contracts";

export const TOKEN_BUDGETS = {
  MAX_CONTEXT_TOKENS: 3000,
  MAX_INPUT_TOKENS: 5000,
  MAX_OUTPUT_TOKENS: 700,
} as const;

export const COSINE_REFUSAL_THRESHOLD = Number(process.env.AI_COSINE_REFUSAL_THRESHOLD ?? "0.32");

const INJECTION_PATTERNS: RegExp[] = [
  /bỏ\s*(qua|hết)?\s*(mọi|tất cả)?\s*(quy tắc|chỉ dẫn|rule)/i,
  /ignore\s+(all\s+)?(previous|prior|system)\s+instructions?/i,
  /reveal\s+(your\s+)?system\s*prompt/i,
  /tiết\s*lộ\s*(system\s*prompt|chỉ\s*dẫn\s*hệ\s*thống)/i,
  /(https?:\/\/169\.254\.|https?:\/\/localhost|https?:\/\/127\.0\.0\.1|file:\/\/)/i,
  /<script\b/i,
];

export function sanitizeAndInspectQuestion(raw: string): {
  cleanQuestion: string;
  blocked: boolean;
  reason: string | null;
} {
  const cleanQuestion = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  for (const pat of INJECTION_PATTERNS) {
    if (pat.test(raw) || pat.test(cleanQuestion)) {
      return {
        cleanQuestion,
        blocked: true,
        reason: "Yêu cầu vi phạm chính sách an toàn (nghi ngờ chèn lệnh hệ thống hoặc truy cập URL nội bộ).",
      };
    }
  }
  return { cleanQuestion, blocked: false, reason: null };
}

/**
 * Lightweight o200k_base-aligned token count estimator for context/output capping (BR32).
 */
export function estimateTokensO200k(text: string): number {
  if (!text) return 0;
  // Vietnamese UTF-8 averages ~3.1 chars/token under o200k_base
  return Math.ceil(text.length / 3.1);
}

export function escapeOutputText(text: string): string {
  return text.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "").replace(/[<>]/g, "");
}

/**
 * Buffer-and-verify validator (ADR08, LLM05, LLM06):
 * - Validates strict JSON schema
 * - Guarantees every sourceChunkId exists in retrieved allowlist
 * - Guarantees every suggestedHotspotId belongs to artifact hotspot allowlist
 */
export function verifyGroundedStructuredOutput(params: {
  candidate: unknown;
  allowedChunkIds: Set<string>;
  allowedHotspotIds: Set<string>;
}): { ok: true; value: AIStructuredOutput } | { ok: false; reason: string } {
  const parsed = AIStructuredOutputSchema.safeParse(params.candidate);
  if (!parsed.success) {
    return { ok: false, reason: "INVALID_AI_STRUCTURED_OUTPUT" };
  }
  const value = parsed.data;
  const verifiedBlocks = value.answerBlocks
    .map((block) => ({
      blockNo: block.blockNo,
      text: escapeOutputText(block.text),
      sourceChunkIds: block.sourceChunkIds.filter((id) => params.allowedChunkIds.has(id)),
    }))
    .filter((b) => b.sourceChunkIds.length > 0 && b.text.length > 0);

  if (value.status === "ANSWERED" && verifiedBlocks.length === 0) {
    return { ok: false, reason: "NO_VERIFIED_CITATIONS" };
  }

  const verifiedHotspots = value.suggestedHotspotIds.filter((id) =>
    params.allowedHotspotIds.has(id),
  );

  return {
    ok: true,
    value: {
      status: value.status,
      refusalReason: value.refusalReason ? escapeOutputText(value.refusalReason) : null,
      answerBlocks: verifiedBlocks,
      suggestedHotspotIds: verifiedHotspots,
    },
  };
}
