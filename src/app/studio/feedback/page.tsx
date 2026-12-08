import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { TableSkeleton } from "@/components/page-skeletons";
import { StudioNav } from "@/components/studio-nav";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/admin";
import { listFeedbackPages, listRecentNotes, type FeedbackPageSummary } from "@/lib/feedback/queries";

export const metadata: Metadata = { title: "Feedback · Studio", robots: { index: false } };

const kindLabel: Record<FeedbackPageSummary["kind"], string> = {
  article: "Article",
  roadmap: "Roadmap",
  sheet: "Sheet",
  dsa: "DSA",
  internals: "How it works",
};

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default function StudioFeedbackPage() {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div className="space-y-2">
          <Eyebrow>Studio</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight">Feedback</h1>
          <p className="text-muted-foreground">Yes and No votes from learning pages, and notes left when a page was not useful.</p>
        </div>
        <StudioNav active="feedback" />
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <FeedbackReport />
      </Suspense>
    </Container>
  );
}

async function FeedbackReport() {
  await connection();
  await requireAdmin();
  const [pages, notes] = await Promise.all([listFeedbackPages(), listRecentNotes()]);
  if (pages.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-dashed p-12 text-center text-muted-foreground">
        No votes yet.
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-10">
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left font-mono text-xs tracking-wider text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Page</th>
              <th className="px-4 py-3 font-medium">Kind</th>
              <th className="px-4 py-3 font-medium">Yes</th>
              <th className="px-4 py-3 font-medium">No</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {pages.map((page) => (
              <tr key={page.path} className="hover:bg-muted/30">
                <td className="px-4 py-3">
                  <Link href={page.path} className="font-medium hover:text-brand">
                    {page.path}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Badge variant="secondary">{kindLabel[page.kind]}</Badge>
                </td>
                <td className="px-4 py-3 tabular-nums">{page.yes}</td>
                <td className="px-4 py-3 tabular-nums">{page.no}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Notes</h2>
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notes yet.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {notes.map((note) => (
              <li key={note.id} className="space-y-1 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <Link href={note.path} className="font-mono hover:text-foreground">
                    {note.path}
                  </Link>
                  <span>
                    {dateFormat.format(note.updatedAt)} · {note.signedIn ? "Signed in" : "Anonymous"}
                  </span>
                </div>
                <p className="text-sm text-pretty whitespace-pre-wrap">{note.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
