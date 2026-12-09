import { describe, expect, it } from "vitest";
import {
  canAdmitAiBudget,
  canShowMetricDimensions,
  computeCanonicalHash,
  createFeedbackReceipt,
  evaluateMakerCheckerReview,
  evaluateScopeAndRole,
  formatAstronomicalYear,
  formatHistoricalPeriod,
  getRateLimitWindowStart,
  gradeQuizSubmission,
  isPointInsideBounds,
  isReleaseAccessible,
  isTranslationStale,
  validateCameraPresetParent,
  validateHistoricalSpan,
  validateRevisionBeforeSubmit,
  verifyFeedbackReceipt,
  verifyGuestCsrfAndOrigin,
} from "../src/index.js";

describe("@bt3d/domain", () => {
  it("formats historical TCN/SCN dates without year 0", () => {
    expect(formatAstronomicalYear(0)).toBe("1 TCN");
    expect(formatAstronomicalYear(-499)).toBe("500 TCN");
    expect(formatAstronomicalYear(1428)).toBe("1428 SCN");
    expect(validateHistoricalSpan(-500, -100)).toBe(true);
    expect(validateHistoricalSpan(200, 100)).toBe(false);
    expect(
      formatHistoricalPeriod({
        periodLabel: "Văn hóa Đông Sơn",
        startYear: -499,
        endYear: 100,
        uncertainty: "ước khoảng",
      }),
    ).toBe("Văn hóa Đông Sơn (500 TCN – 100 SCN) [ước khoảng]");
  });

  it("enforces maker-checker workflow, no selfReview under Option A, and illustration assumptions", () => {
    expect(
      validateRevisionBeforeSubmit({
        status: "DRAFT",
        fidelityType: "ILLUSTRATION",
        assumptions: "",
        claimCount: 0,
      }),
    ).toEqual(["ILLUSTRATION_REQUIRES_ASSUMPTIONS", "CLAIM_EVIDENCE_REQUIRED"]);

    const hash = computeCanonicalHash({ title: "Trống đồng minh họa" });
    expect(
      evaluateMakerCheckerReview({
        currentStatus: "IN_REVIEW",
        currentContentHash: hash,
        reviewedHash: hash,
        authorId: "usr_editor",
        reviewerId: "usr_editor",
        decision: "APPROVE",
      }),
    ).toEqual({ ok: false, code: "SELF_REVIEW_FORBIDDEN" });

    expect(
      evaluateMakerCheckerReview({
        currentStatus: "IN_REVIEW",
        currentContentHash: hash,
        reviewedHash: hash,
        authorId: "usr_editor",
        reviewerId: "usr_reviewer",
        decision: "APPROVE",
      }),
    ).toEqual({ ok: true, nextStatus: "APPROVED" });
  });

  it("detects stale translations, release grace window, and 404 anti-enumeration vs 403", () => {
    expect(isTranslationStale("hash_v1", "hash_v2")).toBe(true);
    const now = new Date("2026-12-09T00:00:00Z");
    expect(isReleaseAccessible("REPLACED", new Date("2026-12-08T12:00:00Z"), now).accessible).toBe(true);
    expect(isReleaseAccessible("REPLACED", new Date("2026-12-07T00:00:00Z"), now)).toEqual({
      accessible: false,
      errorCode: "RELEASE_EXPIRED",
    });

    expect(
      evaluateScopeAndRole({
        assignedExhibitionIds: ["exh_01"],
        targetExhibitionId: "exh_other",
        userRoles: ["ADMIN"],
        requiredRoles: ["ADMIN"],
      }),
    ).toEqual({ allowed: false, status: 404, code: "NOT_FOUND" });

    expect(
      evaluateScopeAndRole({
        assignedExhibitionIds: ["exh_01"],
        targetExhibitionId: "exh_01",
        userRoles: ["EDITOR"],
        requiredRoles: ["PUBLISHER"],
      }),
    ).toEqual({ allowed: false, status: 403, code: "FORBIDDEN" });
  });

  it("validates spatial bounds, CameraPreset XOR, ILLUSTRATIVE scale guard, and EXACT_SET quiz grading", () => {
    expect(validateCameraPresetParent("room_1", null)).toBe(true);
    expect(validateCameraPresetParent("room_1", "asset_1")).toBe(false);
    expect(validateCameraPresetParent(null, null)).toBe(false);
    expect(isPointInsideBounds([0, 1.5, 2], { min: [-5, 0, -5], max: [5, 4, 5] })).toBe(true);
    expect(isPointInsideBounds([9, 1.5, 2], { min: [-5, 0, -5], max: [5, 4, 5] })).toBe(false);
    expect(canShowMetricDimensions("ILLUSTRATIVE", true)).toBe(false);
    expect(canShowMetricDimensions("VERIFIED_METRIC", true)).toBe(true);

    const quiz = gradeQuizSubmission(
      [
        { id: "q1", questionType: "SINGLE", scoringMode: "EXACT_SET", correctOptionIds: ["o1"] },
        { id: "q2", questionType: "MULTI", scoringMode: "EXACT_SET", correctOptionIds: ["o3", "o4"] },
      ],
      [
        { questionId: "q1", selectedOptionIds: ["o1"] },
        { questionId: "q2", selectedOptionIds: ["o3"] }, // partial match fails EXACT_SET
      ],
    );
    expect(quiz.correctCount).toBe(1);
    expect(quiz.scorePercent).toBe(50);
  });

  it("enforces guest CSRF/Origin, feedback receipt hash, rate-limit buckets, and AI budget caps", () => {
    expect(
      verifyGuestCsrfAndOrigin({
        cookieToken: "csrf_token_1234567890",
        headerToken: "csrf_token_1234567890",
        originHeader: "http://localhost:3000",
        refererHeader: undefined,
        allowedOrigins: ["http://localhost:3000"],
      }),
    ).toBe(true);

    const { receiptToken, receiptHash } = createFeedbackReceipt();
    expect(verifyFeedbackReceipt(receiptToken, receiptHash)).toBe(true);
    expect(verifyFeedbackReceipt("wrong_token", receiptHash)).toBe(false);

    const wStart = getRateLimitWindowStart(new Date("2026-12-09T07:24:35Z"), 600);
    expect(wStart.toISOString()).toBe("2026-12-09T07:20:00.000Z");

    expect(
      canAdmitAiBudget({ capUsd: 5.0, actualUsd: 4.5, reservedUsd: 0.45, estimatedRequestUsd: 0.1 }).admitted,
    ).toBe(false);
  });
});
