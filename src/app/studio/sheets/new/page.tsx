import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorSkeleton } from "@/components/page-skeletons";
import { SheetEditor } from "@/components/practice/sheet-editor";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "New sheet", robots: { index: false } };

export default function NewSheetPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <NewSheet />
    </Suspense>
  );
}

async function NewSheet() {
  await requireAdmin();
  return <SheetEditor sheet={null} />;
}
