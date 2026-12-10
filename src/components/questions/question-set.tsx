import { CircleHelp } from "lucide-react";
import type { QuestionTarget } from "@/db/schema";
import { getPublishedQuestions } from "@/lib/questions/queries";
import { QuestionList } from "./question-list";

/**
 * Published questions for one target, under its content. Renders nothing when there are none.
 * Cached per target, so it doesn't slow the page's prefetch.
 */
export async function QuestionSet({ targetType, targetKey }: { targetType: QuestionTarget; targetKey: string }) {
  const questions = await getPublishedQuestions(targetType, targetKey);
  if (questions.length === 0) return null;
  return (
    <section aria-labelledby="check-yourself" className="mt-14 border-t pt-10">
      <h2 id="check-yourself" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
        <CircleHelp className="size-5 text-muted-foreground" aria-hidden /> Check yourself
      </h2>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        {questions.length} {questions.length === 1 ? "question" : "questions"} on what you just read. Pick an answer to see why.
      </p>
      <QuestionList questions={questions} />
    </section>
  );
}
