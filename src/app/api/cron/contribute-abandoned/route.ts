import { revalidateTag } from "next/cache";
import { syncAbandonedRepos } from "@/lib/contribute/sync";
import { contributeTags } from "@/lib/contribute/tags";
import { scheduledTask } from "@/lib/schedules/run";

export const maxDuration = 300;

/**
 * Weekly check of abandoned repos, on Sundays: the regular runs skip them, and any that show human
 * activity again turn active. Run by the "contribute-abandoned" Vercel Schedule (see vercel.json);
 * the schedule/v1beta trigger makes this a private function.
 */
export const POST = scheduledTask(
  async () => {
    const result = await syncAbandonedRepos();
    if (result.revived) revalidateTag(contributeTags.feed, "max");
    return result;
  },
  // A run more than 12 hours late is skipped; next Sunday's covers it.
  { maxLatenessMs: 12 * 3_600_000, maxRunMs: (maxDuration + 60) * 1000 },
);
