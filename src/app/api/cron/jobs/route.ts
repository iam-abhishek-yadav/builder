import { revalidateTag } from "next/cache";
import { syncAllSources } from "@/lib/jobs/sync";
import { jobsTags } from "@/lib/jobs/tags";
import { scheduledTask } from "@/lib/schedules/run";

// Each company board takes a second or two; leave room for a long list.
export const maxDuration = 300;

/**
 * Job import every 6 hours, run by the "jobs-sync" Vercel Schedule (see vercel.json). The schedule/v1beta
 * trigger makes this a private function: no public URL, so only Vercel's scheduler can call it.
 */
export const POST = scheduledTask(
  async () => {
    const result = await syncAllSources();
    revalidateTag(jobsTags.feed, "max");
    return result;
  },
  // Every 6 hours: a run more than 3 hours late is skipped, and the next one picks up everything.
  { maxLatenessMs: 3 * 3_600_000, maxRunMs: (maxDuration + 60) * 1000 },
);
