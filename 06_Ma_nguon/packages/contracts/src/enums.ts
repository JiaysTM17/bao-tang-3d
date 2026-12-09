import { z } from "zod";

export const LocaleSchema = z.enum(["vi", "en"]);
export type Locale = z.infer<typeof LocaleSchema>;

export const FidelityTypeSchema = z.enum(["SCAN", "RECONSTRUCTION", "ILLUSTRATION"]);
export type FidelityType = z.infer<typeof FidelityTypeSchema>;

export const ScaleStatusSchema = z.enum(["VERIFIED_METRIC", "ILLUSTRATIVE"]);
export type ScaleStatus = z.infer<typeof ScaleStatusSchema>;

export const SubjectKindSchema = z.enum([
  "ARTIFACT",
  "SOURCE",
  "ROOM",
  "TOUR",
  "HOTSPOT_SET",
  "AUDIO",
  "QUIZ",
  "TRANSLATION",
]);
export type SubjectKind = z.infer<typeof SubjectKindSchema>;

export const RevisionStatusSchema = z.enum([
  "DRAFT",
  "IN_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "WITHDRAWN",
]);
export type RevisionStatus = z.infer<typeof RevisionStatusSchema>;

export const ReleaseStateSchema = z.enum(["DRAFT", "READY", "PUBLISHED", "REPLACED", "WITHDRAWN"]);
export type ReleaseState = z.infer<typeof ReleaseStateSchema>;

export const RenditionLevelSchema = z.enum(["LOW", "HIGH", "POSTER", "AUDIO"]);
export type RenditionLevel = z.infer<typeof RenditionLevelSchema>;

export const StaffRoleSchema = z.enum(["ADMIN", "EDITOR", "REVIEWER", "PUBLISHER", "OPERATOR"]);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const ReviewDecisionSchema = z.enum(["APPROVE", "REQUEST_CHANGES"]);
export type ReviewDecision = z.infer<typeof ReviewDecisionSchema>;

export const QuestionTypeSchema = z.enum(["SINGLE", "MULTI"]);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const ScoringModeSchema = z.enum(["EXACT_SET"]);
export type ScoringMode = z.infer<typeof ScoringModeSchema>;

export const ClaimStanceSchema = z.enum(["SUPPORTING", "DISPUTED"]);
export type ClaimStance = z.infer<typeof ClaimStanceSchema>;

export const RightsPurposeSchema = z.enum([
  "display",
  "distribute",
  "modify",
  "embed",
  "sendToProvider",
  "audio",
]);
export type RightsPurpose = z.infer<typeof RightsPurposeSchema>;

export const AIRequestStateSchema = z.enum([
  "QUEUED",
  "RETRIEVING",
  "GENERATING",
  "VERIFYING",
  "COMPLETED",
  "REFUSED",
  "CANCELLED",
  "FAILED",
]);
export type AIRequestState = z.infer<typeof AIRequestStateSchema>;

export const FeedbackCategorySchema = z.enum([
  "SOURCE_ERROR",
  "AI_ERROR",
  "MODEL_3D_ERROR",
  "TECHNICAL_ERROR",
]);
export type FeedbackCategory = z.infer<typeof FeedbackCategorySchema>;

export const FeedbackSeveritySchema = z.enum(["S0", "S1", "S2"]);
export type FeedbackSeverity = z.infer<typeof FeedbackSeveritySchema>;

export const FeedbackStateSchema = z.enum([
  "OPEN",
  "TRIAGED",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
]);
export type FeedbackState = z.infer<typeof FeedbackStateSchema>;
