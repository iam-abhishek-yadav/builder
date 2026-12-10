"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, Plus, Trash2, X } from "lucide-react";
import type { QuestionKind, QuestionTarget } from "@/db/schema";
import { selectClass } from "@/components/dsa/player";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteQuestion, saveQuestion, type QuestionFormState } from "@/lib/questions/actions";
import type { TargetOption } from "@/lib/questions/queries";
import { kindHint, kindLabel, targetLabel } from "@/lib/questions/targets";
import { patternOf } from "@/lib/review/patterns";
import { cn } from "@/lib/utils";

export type EditableQuestion = {
  id: string;
  kind: QuestionKind;
  targetType: QuestionTarget;
  targetKey: string;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  skill: string;
  status: "draft" | "published";
};

const KINDS: QuestionKind[] = ["mcq", "spot_pattern", "scale_break"];
const TARGETS: QuestionTarget[] = ["article", "roadmap_step", "problem", "explainer"];
const MAX_CHOICES = 6;

const placeholders: Record<QuestionKind, string> = {
  mcq: "Why does the open path answer with 302 instead of 301?",
  spot_pattern: "Every server must hand out short codes that never collide, without asking the database first. Which approach fits?",
  scale_break: "You add 1 to a clicks column on every redirect. One link goes viral. What breaks first?",
};

export function QuestionEditor({
  question,
  options,
  skills,
  initialTarget,
  notice,
  viewHref,
}: {
  question: EditableQuestion | null;
  options: Record<QuestionTarget, TargetOption[]>;
  skills: string[];
  /** Pre-selected target for a new question, e.g. from "Add another". */
  initialTarget?: { type: QuestionTarget; key: string };
  notice?: string;
  /** Public page the target lives on, if any. */
  viewHref?: string;
}) {
  const [state, action, pending] = useActionState<QuestionFormState, FormData>(
    saveQuestion.bind(null, question?.id ?? null),
    notice ? { ok: true, message: notice } : {},
  );
  const errors = state.fieldErrors ?? {};
  const status = state.status ?? question?.status ?? "draft";

  const [kind, setKind] = useState<QuestionKind>(question?.kind ?? "mcq");
  const [targetType, setTargetType] = useState<QuestionTarget>(question?.targetType ?? initialTarget?.type ?? "article");
  const [targetKey, setTargetKey] = useState(question?.targetKey ?? initialTarget?.key ?? "");
  const [prompt, setPrompt] = useState(question?.prompt ?? "");
  const [choices, setChoices] = useState<string[]>(question?.choices ?? ["", "", "", ""]);
  const [answer, setAnswer] = useState<number>(question?.answerIndex ?? 0);
  const [explanation, setExplanation] = useState(question?.explanation ?? "");
  const [skill, setSkill] = useState(question?.skill ?? suggestSkill(options, initialTarget?.type, initialTarget?.key) ?? "");
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const skillsId = useId();

  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.ok) setDirty(false);
  }

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        formRef.current?.requestSubmit(saveButton.current ?? undefined);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, TargetOption[]>();
    for (const o of options[targetType]) map.set(o.group, [...(map.get(o.group) ?? []), o]);
    return [...map.entries()];
  }, [options, targetType]);

  function pickTarget(type: QuestionTarget, key: string) {
    setTargetType(type);
    setTargetKey(key);
    // Fill the skill from the target when it's still empty.
    if (!skill.trim()) setSkill(suggestSkill(options, type, key) ?? "");
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col">
      <form
        ref={formRef}
        onChange={() => setDirty(true)}
        // Submitted by hand so React doesn't reset the form; the clicked button's intent rides along.
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          // "Publish & add another" publishes too.
          if (data.get("then") === "another") data.set("intent", "publish");
          startTransition(() => action(data));
        }}
        className="flex flex-1 flex-col"
      >
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="answer" value={answer} />
        <div className="sticky top-[5.75rem] z-30 border-b bg-background/95 backdrop-blur sm:top-14">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
            <Link href="/studio/questions" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-3.5" /> Questions
            </Link>
            <Badge variant={status === "published" ? "default" : "outline"}>{status === "published" ? "Published" : "Draft"}</Badge>
            <span className="text-xs text-muted-foreground" role="status" aria-live="polite">
              {pending ? "Saving…" : dirty ? "Unsaved changes" : (state.message ?? "")}
              {state.error && !pending ? <span className="text-destructive">{state.error}</span> : null}
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {viewHref ? (
                <Link href={viewHref} target="_blank" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  View page <ExternalLink />
                </Link>
              ) : null}
              {status === "published" ? (
                <Button type="submit" name="intent" value="unpublish" variant="outline" size="sm" disabled={pending}>
                  Unpublish
                </Button>
              ) : null}
              <Button ref={saveButton} type="submit" name="intent" value="draft" variant="outline" size="sm" disabled={pending}>
                {status === "published" ? "Save" : "Save draft"}
              </Button>
              {!question ? (
                <Button type="submit" name="then" value="another" variant="outline" size="sm" disabled={pending}>
                  Publish & add another
                </Button>
              ) : null}
              <Button type="submit" name="intent" value="publish" size="sm" disabled={pending}>
                {status === "published" ? "Update" : "Publish"}
              </Button>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-6 sm:px-6">
          {/* Kind */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Type</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k);
                    setDirty(true);
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm transition-colors",
                    kind === k ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
                  )}
                >
                  {kindLabel[k]}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{kindHint[kind]}</p>
          </fieldset>

          {/* Target */}
          <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
            <div className="space-y-1.5">
              <Label htmlFor="targetType">Attached to</Label>
              <select
                id="targetType"
                name="targetType"
                value={targetType}
                onChange={(e) => pickTarget(e.target.value as QuestionTarget, "")}
                className={cn(selectClass, "w-full")}
              >
                {TARGETS.map((t) => (
                  <option key={t} value={t}>
                    {targetLabel[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="targetKey">{targetLabel[targetType]}</Label>
              <select
                id="targetKey"
                name="targetKey"
                value={targetKey}
                onChange={(e) => pickTarget(targetType, e.target.value)}
                aria-invalid={errors.targetKey ? true : undefined}
                className={cn(selectClass, "w-full")}
              >
                <option value="">Choose…</option>
                {groups.map(([group, items]) => (
                  <optgroup key={group} label={group}>
                    {items.map((o) => (
                      <option key={o.key} value={o.key}>
                        {o.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {errors.targetKey ? <p className="text-xs text-destructive">{errors.targetKey[0]}</p> : null}
            </div>
          </div>

          {/* Prompt */}
          <div className="space-y-1.5">
            <Label htmlFor="prompt">Question</Label>
            <Textarea
              id="prompt"
              name="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              maxLength={1500}
              placeholder={placeholders[kind]}
              aria-invalid={errors.prompt ? true : undefined}
            />
            {errors.prompt ? <p className="text-xs text-destructive">{errors.prompt[0]}</p> : null}
          </div>

          {/* Choices */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Choices</legend>
            <p className="text-xs text-muted-foreground">Mark the right one. Wrong choices work best when they&apos;re mistakes people really make.</p>
            {choices.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="answer-pick"
                  checked={answer === i}
                  onChange={() => setAnswer(i)}
                  aria-label={`Choice ${i + 1} is the right answer`}
                  className="size-4 shrink-0 accent-emerald-600"
                />
                <Input
                  name="choices"
                  value={c}
                  onChange={(e) => setChoices(choices.map((x, j) => (j === i ? e.target.value : x)))}
                  maxLength={400}
                  placeholder={i === 0 ? "The right answer, or a wrong one" : `Choice ${i + 1}`}
                  aria-label={`Choice ${i + 1}`}
                  className={cn(answer === i && "border-emerald-600/50")}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove choice ${i + 1}`}
                  disabled={choices.length <= 2}
                  onClick={() => {
                    setChoices(choices.filter((_, j) => j !== i));
                    setAnswer(answer === i ? 0 : answer > i ? answer - 1 : answer);
                    setDirty(true);
                  }}
                >
                  <X />
                </Button>
              </div>
            ))}
            {errors.choices ? <p className="text-xs text-destructive">{errors.choices[0]}</p> : null}
            {errors.answerIndex ? <p className="text-xs text-destructive">{errors.answerIndex[0]}</p> : null}
            {choices.length < MAX_CHOICES ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => {
                  setChoices([...choices, ""]);
                  setDirty(true);
                }}
              >
                <Plus /> Add choice
              </Button>
            ) : null}
          </fieldset>

          {/* Explanation */}
          <div className="space-y-1.5">
            <Label htmlFor="explanation">Why (shown after answering)</Label>
            <Textarea
              id="explanation"
              name="explanation"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              rows={3}
              maxLength={1500}
              placeholder="One or two sentences on why the right answer is right, and why the tempting wrong one isn't."
              aria-invalid={errors.explanation ? true : undefined}
            />
            {errors.explanation ? <p className="text-xs text-destructive">{errors.explanation[0]}</p> : null}
          </div>

          {/* Skill */}
          <div className="max-w-sm space-y-1.5">
            <Label htmlFor="skill">Skill</Label>
            <Input
              id="skill"
              name="skill"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              list={skillsId}
              maxLength={60}
              placeholder="Caching"
              aria-invalid={errors.skill ? true : undefined}
              aria-describedby="skill-help"
            />
            <datalist id={skillsId}>
              {skills.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            {errors.skill ? (
              <p className="text-xs text-destructive">{errors.skill[0]}</p>
            ) : (
              <p id="skill-help" className="text-xs text-muted-foreground">
                Mastery is scored per skill. Reuse an existing name so scores add up.
              </p>
            )}
          </div>
        </div>
      </form>

      {question ? (
        <form
          action={deleteQuestion.bind(null, question.id)}
          onSubmit={(e) => {
            if (!confirm("Delete this question? It also leaves everyone's daily review.")) e.preventDefault();
          }}
          className="mx-auto w-full max-w-4xl px-4 pb-10 sm:px-6"
        >
          <Button type="submit" variant="destructive" size="sm">
            <Trash2 /> Delete question
          </Button>
        </form>
      ) : null}
    </div>
  );
}

/** A starting skill for a target: the explainer's topic, or a solved problem's pattern. */
function suggestSkill(options: Record<QuestionTarget, TargetOption[]>, type?: QuestionTarget, key?: string) {
  if (!type || !key) return null;
  if (type === "problem") return patternOf(key);
  return options[type].find((o) => o.key === key)?.skill ?? null;
}
