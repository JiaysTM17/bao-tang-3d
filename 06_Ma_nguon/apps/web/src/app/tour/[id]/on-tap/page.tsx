import { notFound } from "next/navigation";
import { getMuseumStore } from "@bt3d/db";
import { QuizClient } from "@/features/visitor/QuizClient";

export const dynamic = "force-dynamic";

export default async function QuizPage() {
  const store = await getMuseumStore();
  const quiz = store.state.quizzes[0];
  if (!quiz) notFound();

  return (
    <QuizClient
      quiz={{
        id: quiz.id,
        title: quiz.title,
        questions: quiz.questions.map((q) => ({
          id: q.id,
          prompt: q.prompt,
          questionType: q.questionType,
          scoringMode: q.scoringMode,
          options: q.options.map((o) => ({ id: o.id, text: o.text })),
        })),
      }}
    />
  );
}
