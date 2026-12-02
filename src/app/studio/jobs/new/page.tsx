import type { Metadata } from "next";
import { Suspense } from "react";
import { JobEditor } from "@/components/jobs/job-editor";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "New job", robots: { index: false } };

export default function NewJobPage() {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse bg-muted/40" />}>
      <NewJob />
    </Suspense>
  );
}

async function NewJob() {
  await requireAdmin();
  return <JobEditor job={null} />;
}
