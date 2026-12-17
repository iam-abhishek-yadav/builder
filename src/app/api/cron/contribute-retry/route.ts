import { revalidateTag } from "next/cache";
import { syncMissedRepos } from "@/lib/contribute/sync";
import { contributeTags } from "@/lib/contribute/tags";
import { scheduledTask } from "@/lib/schedules/run";

// Usually a handful of repos; the same budget as the full run in case a full run got cut short early.
export const maxDuration = 300;

/**
 * Retry run, 6 hours after the daily full contribute sync: re-syncs only the repos that run missed
 * (GitHub rate limit or time limit) or that failed. Run by the "contribute-retry" Vercel Schedule
 * (see vercel.json); the schedule/v1beta trigger makes this a private function.
 */
export const POST = scheduledTask(
  async () => {
    const result = await syncMissedRepos();
    if (result.repos) revalidateTag(contributeTags.feed, "max");
    return result;
  },
  // A run more than 3 hours late is skipped; the next full run covers everything.
  { maxLatenessMs: 3 * 3_600_000, maxRunMs: (maxDuration + 60) * 1000 },
);
