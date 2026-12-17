import { revalidateTag } from "next/cache";
import { syncFailedSources } from "@/lib/jobs/sync";
import { jobsTags } from "@/lib/jobs/tags";
import { scheduledTask } from "@/lib/schedules/run";

// Usually a handful of sources; the same budget as the full run in case it got cut short early.
export const maxDuration = 300;

/**
 * Retry run, 6 hours after the daily full job import: re-syncs only the sources that run failed
 * or didn't reach. Run by the "jobs-retry" Vercel Schedule (see vercel.json); the schedule/v1beta
 * trigger makes this a private function.
 */
export const POST = scheduledTask(
  async () => {
    const result = await syncFailedSources();
    if (result.sources) revalidateTag(jobsTags.feed, "max");
    return result;
  },
  // A run more than 3 hours late is skipped; the next full run covers everything.
  { maxLatenessMs: 3 * 3_600_000, maxRunMs: (maxDuration + 60) * 1000 },
);
