import { z } from "zod";
import {
  FeedbackCategorySchema,
  LocaleSchema,
  RenditionLevelSchema,
  ReviewDecisionSchema,
  StaffRoleSchema,
  SubjectKindSchema,
} from "./enums.js";

export const Vector3Schema = z.tuple([
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
]);

export const AssetAccessRequestSchema = z.object({
  releaseId: z.string().min(1),
  rendition: RenditionLevelSchema,
});

export const VisitorSessionCreateSchema = z.object({
  noticeVersion: z.string().min(1).default("v3.0"),
});

export const FeedbackCreateSchema = z.object({
  exhibitionId: z.string().min(1),
  category: FeedbackCategorySchema,
  text: z.string().trim().min(5).max(2000),
  context: z
    .object({
      artifactRevisionId: z.string().optional(),
      messageId: z.string().optional(),
      citationIds: z.array(z.string()).optional(),
      url: z.string().optional(),
    })
    .default({}),
  consentEvidence: z.boolean().default(false),
  selectedExcerpts: z.array(z.string().max(1000)).max(5).default([]),
});

export const PrivacyDeleteSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(128),
  confirm: z.literal(true),
});

export const StaffLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export const StaffMfaVerifySchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().trim().min(6).max(32),
});

export const RevisionSubmitSchema = z.object({
  subjectKind: SubjectKindSchema,
  expectedVersion: z.number().int().nonnegative(),
  contentHash: z.string().min(16),
});

export const RevisionReviewSchema = z.object({
  subjectKind: SubjectKindSchema,
  decision: ReviewDecisionSchema,
  reasons: z.string().trim().min(3).max(2000),
  reviewedHash: z.string().min(16),
  selfReview: z.boolean().optional().default(false),
});

export const QuizAttemptCreateSchema = z.object({
  quizRevisionId: z.string().min(1),
  idempotencyKey: z.string().trim().min(8).max(128),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOptionIds: z.array(z.string().min(1)),
      }),
    )
    .min(1),
});

export const UploadTicketCreateSchema = z.object({
  exhibitionId: z.string().min(1),
  kind: z.enum(["MODEL_3D", "IMAGE", "AUDIO"]),
  bytes: z.number().int().positive().max(100 * 1024 * 1024),
  mime: z.string().min(3).max(128),
  expectedHash: z.string().regex(/^[a-f0-9]{64}$/i),
  rightsId: z.string().min(1),
});

export const AnalyticsEventCreateSchema = z.object({
  dedupeId: z.string().min(8).max(128),
  event: z.enum([
    "ARTIFACT_OPEN",
    "MODE_3D_ENTER",
    "MODE_2D_FALLBACK",
    "TOUR_START",
    "TOUR_COMPLETE",
    "AI_ASK",
    "QUIZ_SUBMIT",
  ]),
  releaseId: z.string().min(1),
  exhibitionId: z.string().min(1),
  locale: LocaleSchema.default("vi"),
});

export const StaffInviteCreateSchema = z.object({
  email: z.string().email(),
  exhibitionId: z.string().nullable(),
  role: StaffRoleSchema,
  expiresInHours: z.number().int().min(1).max(168).default(48),
});

export const ArtifactFilterQuerySchema = z.object({
  releaseId: z.string().optional(),
  locale: LocaleSchema.default("vi"),
  q: z.string().trim().max(120).optional(),
  room: z.string().optional(),
  material: z.string().optional(),
  period: z.string().optional(),
  fidelity: z.enum(["SCAN", "RECONSTRUCTION", "ILLUSTRATION"]).optional(),
  cursor: z.string().optional(),
  pageSize: z.coerce.number().int().min(1).max(24).default(24),
});
