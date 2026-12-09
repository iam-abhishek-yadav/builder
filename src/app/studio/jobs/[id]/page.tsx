import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditorSkeleton } from "@/components/page-skeletons";
import { z } from "zod";
import { JobEditor } from "@/components/jobs/job-editor";
import { requireAdmin } from "@/lib/admin";
import { getManualJobForEdit } from "@/lib/jobs/queries";

export const metadata: Metadata = { title: "Edit job", robots: { index: false } };

const istDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }); // yyyy-mm-dd

export default function EditJobPage({ params, searchParams }: PageProps<"/studio/jobs/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditJob params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditJob({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: PageProps<"/studio/jobs/[id]">["searchParams"];
}) {
  await requireAdmin();
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const j = await getManualJobForEdit(id);
  if (!j) notFound();
  return (
    <JobEditor
      key={j.id}
      justCreated={created === "1"}
      job={{
        id: j.id,
        title: j.title,
        company: j.company,
        applyUrl: j.applyUrl,
        location: j.location,
        cities: j.cities,
        remote: j.remote,
        role: j.role,
        level: j.level,
        salary: j.salary ?? "",
        note: j.note ?? "",
        description: j.description ?? "",
        deadline: j.deadline ? istDate.format(j.deadline) : "",
        featured: j.featured,
        status: j.status,
      }}
    />
  );
}
