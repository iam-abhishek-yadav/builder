import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { z } from "zod";
import { TableSkeleton } from "@/components/page-skeletons";
import { Container, Eyebrow } from "@/components/container";
import { StudioNav } from "@/components/studio-nav";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { questionTarget, type QuestionTarget } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { describeTarget, getTargetOptions, listAllQuestions } from "@/lib/questions/queries";
import { kindLabel, targetLabel } from "@/lib/questions/targets";

export const metadata: Metadata = { title: "Questions · Studio", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

/** `?target=article:<id>` narrows the list to one target. */
function parseTarget(raw: string | string[] | undefined): { targetType: QuestionTarget; targetKey: string } | undefined {
  if (typeof raw !== "string") return undefined;
  const i = raw.indexOf(":");
  const type = z.enum(questionTarget.enumValues).safeParse(raw.slice(0, i));
  const key = raw.slice(i + 1);
  return i > 0 && type.success && key ? { targetType: type.data, targetKey: key } : undefined;
}

export default function StudioQuestionsPage({ searchParams }: PageProps<"/studio/questions">) {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div className="space-y-2">
          <Eyebrow>Studio</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight">Questions</h1>
          <p className="text-muted-foreground">
            Questions on articles, roadmap steps, problems and explainers. They show under the content and feed the daily review.
          </p>
        </div>
        <StudioNav active="questions" />
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <QuestionTable searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function QuestionTable({ searchParams }: { searchParams: PageProps<"/studio/questions">["searchParams"] }) {
  await requireAdmin();
  const filter = parseTarget((await searchParams).target);
  const [questions, options] = await Promise.all([listAllQuestions(filter), getTargetOptions()]);
  const newHref = filter ? `/studio/questions/new?target=${filter.targetType}:${encodeURIComponent(filter.targetKey)}` : "/studio/questions/new";

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {filter ? (
          <p className="text-sm">
            <span className="text-muted-foreground">{targetLabel[filter.targetType]}: </span>
            <span className="font-medium">{describeTarget(options, filter.targetType, filter.targetKey)}</span>
            <span className="text-muted-foreground"> · {questions.length} {questions.length === 1 ? "question" : "questions"} · </span>
            <Link href="/studio/questions" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Show all
            </Link>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {questions.length} {questions.length === 1 ? "question" : "questions"}. Click a target to see only its questions.
          </p>
        )}
        <Link href={newHref} className={buttonVariants()}>
          <Plus /> New question
        </Link>
      </div>
      {questions.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed p-12 text-center text-muted-foreground">No questions yet. Write the first one.</div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left font-mono text-xs tracking-wider text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Question</th>
                <th className="px-4 py-3 font-medium">Attached to</th>
                <th className="px-4 py-3 font-medium">Skill</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Updated (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {questions.map((q) => (
                <tr key={q.id} className="align-top hover:bg-muted/30">
                  <td className="max-w-md px-4 py-3">
                    <Link href={`/studio/questions/${q.id}`} className="line-clamp-2 font-medium hover:text-brand">
                      {q.prompt}
                    </Link>
                    <div className="font-mono text-xs text-muted-foreground">{kindLabel[q.kind]}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/studio/questions?target=${q.targetType}:${encodeURIComponent(q.targetKey)}`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {describeTarget(options, q.targetType, q.targetKey)}
                    </Link>
                    <div className="font-mono text-xs text-muted-foreground">{targetLabel[q.targetType]}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{q.skill}</td>
                  <td className="px-4 py-3">
                    <Badge variant={q.status === "published" ? "default" : "outline"}>{q.status === "published" ? "Published" : "Draft"}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{dateFormat.format(q.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
