import { ArrowUpRight, MessageSquare, Star, UserCheck } from "lucide-react";
import { SaveRepoButton } from "@/components/contribute/save-repo";
import { CompanyTile } from "@/components/jobs/job-row";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { Skeleton } from "@/components/ui/skeleton";
import { labelKind } from "@/lib/contribute/labels";
import type { IssueListItem } from "@/lib/contribute/queries";
import { cn } from "@/lib/utils";

const day = 86_400_000;
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / day);

export function ago(days: number) {
  if (days <= 0) return "today";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months}mo ago` : `${Math.floor(months / 12)}y ago`;
}

export const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** "Active: merged 3d ago", from the latest human merge or commit. */
export function activityLabel(iso: string | null) {
  if (!iso) return null;
  const d = daysSince(iso);
  return d <= 0 ? "Active today" : `Active ${ago(d)}`;
}

/** One issue. The whole row opens it on GitHub in a new tab; the save button sits above the link. */
export function IssueRow({ issue, isNew }: { issue: IssueListItem; isNew?: boolean }) {
  const days = daysSince(issue.openedAt);
  const full = `${issue.owner}/${issue.repo}`;
  const activity = activityLabel(issue.lastHumanActivityAt);
  return (
    <li className="group relative flex gap-4 px-4 py-4 transition-colors hover:bg-muted/50 sm:px-5">
      <CompanyTile name={issue.owner} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
          <span className="truncate font-medium text-foreground/90">{full}</span>
          <span className="inline-flex items-center gap-0.5 text-xs tabular-nums">
            <Star className="size-3" aria-hidden />
            <span className="sr-only">Stars:</span> {compact.format(issue.stars)}
          </span>
          {issue.language ? <span className="text-xs">· {issue.language}</span> : null}
          {activity ? (
            <span className="inline-flex items-center gap-1 text-xs">
              · {activity}
            </span>
          ) : null}
        </p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h2 className="min-w-0 leading-snug font-medium wrap-anywhere">
            <a
              href={issue.url}
              target="_blank"
              rel="noopener noreferrer"
              className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4 focus-visible:underline"
            >
              {issue.title}
              <span className="sr-only"> in {full} (opens on GitHub)</span>
            </a>
          </h2>
          <span className="flex shrink-0 items-center gap-2 pt-0.5 text-xs text-muted-foreground">
            {isNew ? (
              <span className="font-medium text-foreground">New for you</span>
            ) : days <= 3 ? (
              <span className="font-medium text-success">New</span>
            ) : null}
            <time dateTime={issue.openedAt}>{ago(days)}</time>
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          {issue.labels.slice(0, 4).map((l) => (
            <span
              key={l}
              className={cn(
                "max-w-48 truncate rounded-md border px-1.5 py-px",
                labelKind(l) ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {l}
            </span>
          ))}
          {issue.taken ? (
            <span className="inline-flex items-center gap-1 font-medium text-warning">
              <UserCheck className="size-3" aria-hidden /> Someone&apos;s on it
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 px-1 text-muted-foreground">
            <MessageSquare className="size-3" aria-hidden />
            <span className="tabular-nums">{issue.comments}</span>
            <span className="sr-only">comments</span>
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <SaveRepoButton repoId={issue.repoId} repoName={full} />
            <span className="hidden h-8 items-center gap-1 rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors group-hover:bg-muted sm:inline-flex">
              View issue <ArrowUpRight className="size-3.5" aria-hidden />
            </span>
          </span>
        </div>
      </div>
    </li>
  );
}

/** Same structure and line heights as IssueRow, so rows don't resize when they load. */
export function IssueListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul className="divide-y border-y" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex gap-4 px-4 py-4 sm:px-5">
          <Skeleton className="size-10 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1">
            <SkeletonText className="text-sm" width={`${40 - (i % 2) * 10}%`} />
            <div className="mt-1 flex items-start justify-between gap-3">
              <SkeletonText as="span" className="block flex-1 leading-snug font-medium" width={`${75 - (i % 3) * 12}%`} />
              <SkeletonText as="span" className="block pt-0.5 text-xs" width="3rem" />
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 text-xs">
              <span className="rounded-md bg-muted px-2 py-0.5">
                <span className="invisible">good first issue</span>
              </span>
              <span className="ml-auto hidden h-8 items-center rounded-md border px-3 text-sm sm:inline-flex">
                <span className="invisible">View issue ↗</span>
              </span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
