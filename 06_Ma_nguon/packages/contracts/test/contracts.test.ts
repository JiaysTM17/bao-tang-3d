import { describe, expect, it } from "vitest";
import {
  AICreateRequestSchema,
  AIStructuredOutputSchema,
  ArtifactFilterQuerySchema,
  ERROR_HTTP_STATUS,
  FeedbackCreateSchema,
  SubjectKindSchema,
  UploadTicketCreateSchema,
  buildErrorEnvelope,
  decodeCursor,
  encodeCursor,
} from "../src/index.js";

describe("@bt3d/contracts", () => {
  it("encodes and decodes release-pinned cursor payloads safely", () => {
    const encoded = encodeCursor({ sortKey: "001", id: "art_01", releaseId: "rel_01" });
    expect(decodeCursor(encoded)).toEqual({ sortKey: "001", id: "art_01", releaseId: "rel_01" });
    expect(decodeCursor("not-valid-base64-json")).toBeNull();
  });

  it("enforces all 8 SubjectKind values for A25/A26/TranslationRevision", () => {
    expect(SubjectKindSchema.options).toEqual([
      "ARTIFACT",
      "SOURCE",
      "ROOM",
      "TOUR",
      "HOTSPOT_SET",
      "AUDIO",
      "QUIZ",
      "TRANSLATION",
    ]);
  });

  it("validates AI question length <= 1000 and strict answerBlocks schema", () => {
    const valid = AICreateRequestSchema.safeParse({
      question: "Trống đồng có hoa văn gì?",
      context: {
        exhibitionSlug: "di-san-viet-nam",
        releaseId: "rel_01",
        artifactId: "art_01",
        locale: "vi",
        contextEpoch: 1,
      },
      idempotencyKey: "req-12345678",
    });
    expect(valid.success).toBe(true);

    const tooLong = AICreateRequestSchema.safeParse({
      question: "a".repeat(1001),
      context: {
        exhibitionSlug: "di-san-viet-nam",
        releaseId: "rel_01",
        locale: "vi",
        contextEpoch: 1,
      },
      idempotencyKey: "req-12345678",
    });
    expect(tooLong.success).toBe(false);

    const out = AIStructuredOutputSchema.safeParse({
      status: "ANSWERED",
      refusalReason: null,
      answerBlocks: [{ blockNo: 1, text: "Mặt trống có hình ngôi sao nhiều cánh.", sourceChunkIds: ["chk_01"] }],
      suggestedHotspotIds: ["hs_01"],
    });
    expect(out.success).toBe(true);
  });

  it("enforces search query <= 120 chars and feedback <= 2000 chars and upload <= 100 MB", () => {
    expect(ArtifactFilterQuerySchema.safeParse({ q: "x".repeat(121) }).success).toBe(false);
    expect(
      FeedbackCreateSchema.safeParse({
        exhibitionId: "exh_01",
        category: "SOURCE_ERROR",
        text: "x".repeat(2001),
      }).success,
    ).toBe(false);
    expect(
      UploadTicketCreateSchema.safeParse({
        exhibitionId: "exh_01",
        kind: "MODEL_3D",
        bytes: 100 * 1024 * 1024 + 1,
        mime: "model/gltf-binary",
        expectedHash: "a".repeat(64),
        rightsId: "rig_01",
      }).success,
    ).toBe(false);
  });

  it("maps error codes to exact HTTP status codes and builds standard error envelopes", () => {
    expect(ERROR_HTTP_STATUS.NOT_FOUND).toBe(404);
    expect(ERROR_HTTP_STATUS.VERSION_CONFLICT).toBe(409);
    expect(ERROR_HTTP_STATUS.RATE_LIMITED).toBe(429);
    const env = buildErrorEnvelope("VALIDATION_ERROR", "Dữ liệu không hợp lệ", "req_123", {
      fieldErrors: [{ field: "question", reason: "MAX_LENGTH_1000" }],
    });
    expect(env.error.code).toBe("VALIDATION_ERROR");
    expect(env.requestId).toBe("req_123");
  });
});
