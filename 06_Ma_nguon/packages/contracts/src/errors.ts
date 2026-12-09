import { z } from "zod";

export const ErrorCodeSchema = z.enum([
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VERSION_CONFLICT",
  "IDEMPOTENCY_MISMATCH",
  "RELEASE_EXPIRED",
  "CONTENT_WITHDRAWN",
  "PAYLOAD_TOO_LARGE",
  "VALIDATION_ERROR",
  "RATE_LIMITED",
  "SERVICE_UNAVAILABLE",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VERSION_CONFLICT: 409,
  IDEMPOTENCY_MISMATCH: 409,
  RELEASE_EXPIRED: 410,
  CONTENT_WITHDRAWN: 410,
  PAYLOAD_TOO_LARGE: 413,
  VALIDATION_ERROR: 422,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
};

export const FieldErrorSchema = z.object({
  field: z.string(),
  reason: z.string(),
});
export type FieldError = z.infer<typeof FieldErrorSchema>;

export const ApiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
    fieldErrors: z.array(FieldErrorSchema).default([]),
    retryAfterSeconds: z.number().int().nonnegative().nullable().default(null),
  }),
  requestId: z.string(),
});
export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>;

export function buildErrorEnvelope(
  code: ErrorCode,
  message: string,
  requestId: string,
  options?: { fieldErrors?: FieldError[]; retryAfterSeconds?: number | null },
): ApiErrorEnvelope {
  return {
    error: {
      code,
      message,
      fieldErrors: options?.fieldErrors ?? [],
      retryAfterSeconds: options?.retryAfterSeconds ?? null,
    },
    requestId,
  };
}
