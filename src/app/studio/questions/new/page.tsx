import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { EditorSkeleton } from "@/components/page-skeletons";
import { QuestionEditor } from "@/components/questions/question-editor";
import { questionTarget } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { getTargetOptions, listSkills, targetHref } from "@/lib/questions/queries";

export const metadata: Metadata = { title: "New question", robots: { index: false } };

export default function NewQuestionPage({ searchParams }: PageProps<"/studio/questions/new">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <NewQuestion searchParams={searchParams} />
    </Suspense>
  );
}

async function NewQuestion({ searchParams }: { searchParams: PageProps<"/studio/questions/new">["searchParams"] }) {
  await requireAdmin();
  const { target, added } = await searchParams;
  const raw = typeof target === "string" ? target : "";
  const i = raw.indexOf(":");
  const type = z.enum(questionTarget.enumValues).safeParse(raw.slice(0, i));
  const initialTarget = i > 0 && type.success ? { type: type.data, key: raw.slice(i + 1) } : undefined;

  const [options, skills, viewHref] = await Promise.all([
    getTargetOptions(),
    listSkills(),
    initialTarget ? targetHref(initialTarget.type, initialTarget.key) : Promise.resolve(undefined),
  ]);
  return (
    <QuestionEditor
      // A fresh editor after "Publish & add another".
      key={typeof added === "string" ? added : "new"}
      question={null}
      options={options}
      skills={skills}
      initialTarget={initialTarget}
      viewHref={viewHref}
      notice={added ? "Published. Write the next one." : undefined}
    />
  );
}
