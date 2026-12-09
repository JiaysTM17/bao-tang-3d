import { z } from "zod";
import { AIRequestStateSchema, LocaleSchema } from "./enums.js";

export const AIContextSchema = z.object({
  exhibitionSlug: z.string().min(1),
  releaseId: z.string().min(1),
  artifactId: z.string().min(1).optional(),
  artifactRevisionId: z.string().min(1).optional(),
  hotspotId: z.string().min(1).optional(),
  locale: LocaleSchema.default("vi"),
  contextEpoch: z.number().int().nonnegative(),
});
export type AIContext = z.infer<typeof AIContextSchema>;

export const AICreateRequestSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  context: AIContextSchema,
  idempotencyKey: z.string().trim().min(8).max(128),
});
export type AICreateRequest = z.infer<typeof AICreateRequestSchema>;

export const AICitationSchema = z.object({
  chunkId: z.string().min(1),
  sourceRevisionId: z.string().min(1),
  sourceTitle: z.string().min(1),
  locatorId: z.string().min(1),
  excerpt: z.string().min(1),
  url: z.string().min(1),
});
export type AICitation = z.infer<typeof AICitationSchema>;

export const AIAnswerBlockSchema = z.object({
  blockNo: z.number().int().min(1),
  text: z.string().min(1),
  sourceChunkIds: z.array(z.string().min(1)).min(1),
});
export type AIAnswerBlock = z.infer<typeof AIAnswerBlockSchema>;

/**
 * Strict OpenAI Structured Outputs schema per BT05 & ADR16/ADR24.
 */
export const AIStructuredOutputSchema = z.object({
  status: z.enum(["ANSWERED", "REFUSED"]),
  refusalReason: z.string().nullable(),
  answerBlocks: z.array(AIAnswerBlockSchema),
  suggestedHotspotIds: z.array(z.string()).max(4),
});
export type AIStructuredOutput = z.infer<typeof AIStructuredOutputSchema>;

export const AIResultPayloadSchema = z.object({
  requestId: z.string(),
  state: AIRequestStateSchema,
  contextEcho: AIContextSchema,
  answerBlocks: z.array(AIAnswerBlockSchema),
  citations: z.array(AICitationSchema),
  suggestedHotspotIds: z.array(z.string()),
  refusalReason: z.string().nullable(),
  nextActions: z.array(z.string()),
  topCosineScore: z.number().min(0).max(1).nullable(),
});
export type AIResultPayload = z.infer<typeof AIResultPayloadSchema>;

export const AIStreamEventSchema = z.object({
  eventId: z.number().int().positive(),
  requestId: z.string(),
  state: AIRequestStateSchema,
  result: AIResultPayloadSchema.nullable(),
});
export type AIStreamEvent = z.infer<typeof AIStreamEventSchema>;
