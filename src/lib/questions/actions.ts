"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { question, questionKind, questionTarget, reviewCard } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { clientIp, consumeRate } from "@/lib/rate-limit";
import { applyAnswer } from "@/lib/review/record";
import { getCurrentUser } from "@/lib/session";
import { getExplainer } from "./explainers";
import { getQuestionForCheck, nextPosition } from "./queries";
import { questionTags } from "./tags";
import { cardKey } from "./targets";

// ---- Readers ----

/** Checks spot-the-answer clicks on article and explainer pages, from one network. */
const CHECKS_PER_HOUR = 300;

export type CheckResult =
  | { ok: true; correct: boolean; answerIndex: number; explanation: string; addedToReview: boolean; signedIn: boolean }
  | { ok: false; error: string };

/**
 * Checks an answer to a published question. Signed-in builders also get the question added to
 * their daily review (the first time they answer it).
 */
export async function checkAnswer(questionId: string, choice: number): Promise<CheckResult> {
  if (!z.uuid().safeParse(questionId).success || !Number.isInteger(choice)) return { ok: false, error: "Bad request" };
  if (!(await consumeRate(`qcheck:${await clientIp()}`, CHECKS_PER_HOUR))) return { ok: false, error: "Too many answers. Try again later." };
  const q = await getQuestionForCheck(questionId);
  if (!q || choice < 0 || choice >= q.choices.length) return { ok: false, error: "That question is no longer available." };

  const correct = choice === q.answerIndex;
  const me = await getCurrentUser();
  let addedToReview = false;
  if (me) {
    ({ added: addedToReview } = await applyAnswer({ userId: me.id, cardKey: cardKey.question(q.id), skill: q.skill, correct, source: "inline" }));
  }
  return { ok: true, correct, answerIndex: q.answerIndex, explanation: q.explanation, addedToReview, signedIn: Boolean(me) };
}

// ---- Studio ----

const questionSchema = z
  .object({
    kind: z.enum(questionKind.enumValues),
    targetType: z.enum(questionTarget.enumValues),
    targetKey: z.string().trim().min(1, "Pick what this question is about").max(200),
    prompt: z.string().trim().min(10, "At least 10 characters").max(1500, "At most 1,500 characters"),
    choices: z
      .array(z.string().trim().max(400, "Choices are at most 400 characters"))
      .transform((c) => c.filter(Boolean))
      .pipe(z.array(z.string()).min(2, "Write at least two choices").max(6, "At most six choices")),
    answerIndex: z.coerce.number().int().min(0, "Mark the right answer"),
    explanation: z.string().trim().max(1500, "At most 1,500 characters"),
    skill: z.string().trim().min(2, "Name the skill this counts toward").max(60, "At most 60 characters"),
  })
  .superRefine((v, ctx) => {
    if (v.answerIndex >= v.choices.length) ctx.addIssue({ code: "custom", path: ["answerIndex"], message: "Mark the right answer" });
    if (new Set(v.choices.map((c) => c.toLowerCase())).size !== v.choices.length) {
      ctx.addIssue({ code: "custom", path: ["choices"], message: "Two choices are the same" });
    }
    if (v.targetType === "explainer" && !getExplainer(v.targetKey)) {
      ctx.addIssue({ code: "custom", path: ["targetKey"], message: "Unknown explainer" });
    }
  });

export type QuestionFormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Partial<Record<keyof z.input<typeof questionSchema>, string[]>>;
  status?: "draft" | "published";
};

export async function saveQuestion(questionId: string | null, _prev: QuestionFormState, formData: FormData): Promise<QuestionFormState> {
  await requireAdmin();
  const author = await getCurrentUser();
  if (!author) return { error: "Sign in again." };

  // Choices arrive in order with the right one marked by its position among the non-empty ones.
  const rawChoices = formData.getAll("choices").map(String);
  const marked = Number(formData.get("answer") ?? -1);
  const answerIndex = rawChoices.slice(0, Math.max(0, marked)).filter((c) => c.trim()).length;
  const markedEmpty = marked < 0 || !rawChoices[marked]?.trim();

  const parsed = questionSchema.safeParse({
    kind: String(formData.get("kind") ?? "mcq"),
    targetType: String(formData.get("targetType") ?? ""),
    targetKey: String(formData.get("targetKey") ?? ""),
    prompt: String(formData.get("prompt") ?? ""),
    choices: rawChoices,
    answerIndex: markedEmpty ? -1 : answerIndex,
    explanation: String(formData.get("explanation") ?? ""),
    skill: String(formData.get("skill") ?? ""),
  });
  if (!parsed.success) return { error: "Fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  if (questionId && !z.uuid().safeParse(questionId).success) return { error: "Question not found." };

  const existing = questionId ? (await db.select().from(question).where(eq(question.id, questionId)).limit(1))[0] : undefined;
  if (questionId && !existing) return { error: "Question not found." };

  const intent = String(formData.get("intent") ?? "draft");
  const status = intent === "publish" ? "published" : intent === "unpublish" ? "draft" : (existing?.status ?? "draft");
  const d = parsed.data;
  const movedTarget = !existing || existing.targetType !== d.targetType || existing.targetKey !== d.targetKey;
  const row = {
    kind: d.kind,
    targetType: d.targetType,
    targetKey: d.targetKey,
    prompt: d.prompt,
    choices: d.choices,
    answerIndex: d.answerIndex,
    explanation: d.explanation,
    skill: d.skill,
    status,
    ...(movedTarget ? { position: await nextPosition(d.targetType, d.targetKey) } : {}),
  } as const;

  let id = questionId;
  if (existing) {
    await db.update(question).set(row).where(eq(question.id, existing.id));
  } else {
    const [created] = await db.insert(question).values({ ...row, authorId: author.id }).returning({ id: question.id });
    id = created.id;
  }
  updateTag(questionTags.questions);
  updateTag(questionTags.target(d.targetType, d.targetKey));
  if (existing && movedTarget) updateTag(questionTags.target(existing.targetType, existing.targetKey));

  if (!existing) {
    const next = String(formData.get("then") ?? "") === "another";
    redirect(next ? `/studio/questions/new?target=${d.targetType}:${encodeURIComponent(d.targetKey)}&added=${Date.now()}` : `/studio/questions/${id}?created=1`);
  }
  const message =
    intent === "publish" ? (existing.status === "published" ? "Published changes." : "Published.")
    : intent === "unpublish" ? "Unpublished. The question is a draft again."
    : "Saved.";
  return { ok: true, message, status };
}

export async function deleteQuestion(questionId: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(questionId).success) return;
  const [deleted] = await db
    .delete(question)
    .where(eq(question.id, questionId))
    .returning({ targetType: question.targetType, targetKey: question.targetKey });
  if (deleted) {
    // Its cards would otherwise linger in decks and mastery with nothing to show.
    await db.delete(reviewCard).where(eq(reviewCard.cardKey, cardKey.question(questionId)));
    updateTag(questionTags.questions);
    updateTag(questionTags.target(deleted.targetType, deleted.targetKey));
  }
  redirect("/studio/questions");
}
