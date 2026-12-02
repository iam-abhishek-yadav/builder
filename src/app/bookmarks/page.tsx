import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bookmark } from "lucide-react";
import { ProjectListSkeleton, ProjectRow } from "@/components/launchpad/project-row";
import { buttonVariants } from "@/components/ui/button";
import { getBookmarkedProjects, getViewerState } from "@/lib/launchpad/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Bookmarks" };

export default function BookmarksPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Bookmarks</h1>
      <Suspense fallback={<ProjectListSkeleton rows={3} />}>
        <BookmarkList />
      </Suspense>
    </div>
  );
}

async function BookmarkList() {
  const user = await requireUser("/bookmarks");
  const projects = await getBookmarkedProjects(user.id);
  if (projects.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center text-sm">
        <Bookmark className="mx-auto size-5 text-muted-foreground" aria-hidden />
        <p className="mt-3 font-medium">Nothing saved yet</p>
        <p className="mt-1 text-muted-foreground">Bookmark projects on the Launchpad to find them here later.</p>
        <Link href="/launchpad" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>
          Browse the Launchpad
        </Link>
      </div>
    );
  }
  const { voted } = await getViewerState(user.id, projects.map((p) => p.id));
  return (
    <ul className="space-y-1">
      {projects.map((p) => (
        <ProjectRow key={p.id} project={p} voted={voted.includes(p.id)} signedIn />
      ))}
    </ul>
  );
}
