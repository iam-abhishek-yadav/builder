import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { UpvoteButton } from "@/components/launchpad/upvote-button";
import type { ProjectSummary } from "@/lib/launchpad/queries";

export function ProjectRow({
  project,
  rank,
  voted,
  signedIn,
}: {
  project: ProjectSummary;
  rank?: number;
  voted: boolean;
  signedIn: boolean;
}) {
  return (
    <li className="group relative flex items-center gap-4 rounded-xl p-3 transition-colors hover:bg-muted/60">
      {rank ? (
        <span className="w-5 text-right text-sm text-muted-foreground tabular-nums">{rank}</span>
      ) : null}
      <div className="min-w-0 flex-1">
        <Link href={`/p/${project.slug}`} prefetch className="font-medium after:absolute after:inset-0">
          {project.name}
        </Link>
        <p className="truncate text-sm text-muted-foreground">{project.tagline}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {/* A row of "0" comments reads as a dead board; the count shows once there is one. */}
          {project.commentCount > 0 ? (
            <span className="flex items-center gap-1">
              <MessageSquare className="size-3.5" aria-hidden /> {project.commentCount}
              <span className="sr-only">{project.commentCount === 1 ? "comment" : "comments"}</span>
            </span>
          ) : null}
          {project.techStack.slice(0, 4).map((t) => (
            <Badge key={t} variant="secondary" className="font-normal">
              {t}
            </Badge>
          ))}
        </div>
      </div>
      {/* Sits above the stretched link so it stays clickable. */}
      <div className="relative z-10">
        <UpvoteButton
          projectId={project.id}
          count={project.voteCount}
          voted={voted}
          signedIn={signedIn}
        />
      </div>
    </li>
  );
}

/** Mirrors ProjectRow line for line (name, tagline, meta row, upvote box). */
export function ProjectListSkeleton({ rows = 5, ranked = false }: { rows?: number; ranked?: boolean }) {
  return (
    <ul className="space-y-1" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-4 rounded-xl p-3">
          {ranked ? <span className="w-5" /> : null}
          <div className="min-w-0 flex-1">
            <SkeletonText className="font-medium" width={`${30 + (i % 3) * 8}%`} />
            <SkeletonText className="text-sm" width={`${60 - (i % 2) * 15}%`} />
            <div className="mt-1.5 flex gap-1.5">
              <span className="h-5 w-8 rounded-4xl bg-muted" />
              <span className="h-5 w-14 rounded-4xl bg-muted" />
            </div>
          </div>
          <Skeleton className="h-14 w-12 rounded-lg" />
        </li>
      ))}
    </ul>
  );
}
