import type { QuestionType, ScoringMode } from "@bt3d/contracts";

export interface QuizQuestionDef {
  id: string;
  questionType: QuestionType;
  scoringMode: ScoringMode;
  correctOptionIds: string[];
}

export interface QuizSubmissionItem {
  questionId: string;
  selectedOptionIds: string[];
}

export interface QuizScoreResult {
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  breakdown: Array<{
    questionId: string;
    correct: boolean;
    expectedOptionIds: string[];
    selectedOptionIds: string[];
  }>;
}

/**
 * Server-side EXACT_SET scoring for SINGLE and MULTI questions (BT04 / BT09).
 */
export function gradeQuizSubmission(
  questions: QuizQuestionDef[],
  submissions: QuizSubmissionItem[],
): QuizScoreResult {
  const subMap = new Map(submissions.map((s) => [s.questionId, new Set(s.selectedOptionIds)]));
  const breakdown = questions.map((q) => {
    const expected = new Set(q.correctOptionIds);
    const selected = subMap.get(q.id) ?? new Set<string>();
    const isSingleValid = q.questionType === "SINGLE" ? selected.size <= 1 : true;
    const isExactMatch =
      isSingleValid &&
      expected.size === selected.size &&
      [...expected].every((id) => selected.has(id));

    return {
      questionId: q.id,
      correct: isExactMatch,
      expectedOptionIds: [...expected],
      selectedOptionIds: [...selected],
    };
  });

  const correctCount = breakdown.filter((b) => b.correct).length;
  const totalQuestions = questions.length;
  const scorePercent = totalQuestions === 0 ? 0 : Math.round((correctCount / totalQuestions) * 100);

  return { totalQuestions, correctCount, scorePercent, breakdown };
}
