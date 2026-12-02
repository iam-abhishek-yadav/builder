import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorSkeleton } from "@/components/page-skeletons";
import { JobEditor } from "@/components/jobs/job-editor";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "New job", robots: { index: false } };

export default function NewJobPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <NewJob />
    </Suspense>
  );
}

async function NewJob() {
  await requireAdmin();
  return <JobEditor job={null} />;
}
