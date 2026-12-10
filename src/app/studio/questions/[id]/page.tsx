import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { EditorSkeleton } from "@/components/page-skeletons";
import { QuestionEditor } from "@/components/questions/question-editor";
import { requireAdmin } from "@/lib/admin";
import { getQuestionForEdit, getTargetOptions, listSkills, targetHref } from "@/lib/questions/queries";

export const metadata: Metadata = { title: "Edit question", robots: { index: false } };

export default function EditQuestionPage({ params, searchParams }: PageProps<"/studio/questions/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditQuestion params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditQuestion({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: PageProps<"/studio/questions/[id]">["searchParams"];
}) {
  await requireAdmin();
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const q = await getQuestionForEdit(id);
  if (!q) notFound();
  const [options, skills, viewHref] = await Promise.all([getTargetOptions(), listSkills(), targetHref(q.targetType, q.targetKey)]);
  return (
    <QuestionEditor
      key={q.id}
      question={{
        id: q.id,
        kind: q.kind,
        targetType: q.targetType,
        targetKey: q.targetKey,
        prompt: q.prompt,
        choices: q.choices,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
        skill: q.skill,
        status: q.status,
      }}
      options={options}
      skills={skills}
      viewHref={viewHref}
      notice={created === "1" ? "Created." : undefined}
    />
  );
}
