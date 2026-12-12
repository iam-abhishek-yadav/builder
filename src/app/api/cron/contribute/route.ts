import { revalidateTag } from "next/cache";
import { syncRepos } from "@/lib/contribute/sync";
import { contributeTags } from "@/lib/contribute/tags";
import { scheduledTask } from "@/lib/schedules/run";

// ~800 repos at 25 per GitHub call; the sync stops itself at 240s and resumes next run.
export const maxDuration = 300;

/**
 * Full good-first-issue import every 12 hours, run by the "contribute-sync" Vercel Schedule (see vercel.json). The
 * schedule/v1beta trigger makes this a private function: no public URL, so only Vercel's scheduler can call it.
 */
export const POST = scheduledTask(
  async () => {
    const result = await syncRepos();
    revalidateTag(contributeTags.feed, "max");
    return result;
  },
  // Every 12 hours, with a retry run (contribute-retry) 6 hours after each. A run more than 3 hours
  // late is skipped; the retry run or the next full run picks up from the oldest repos.
  { maxLatenessMs: 3 * 3_600_000, maxRunMs: (maxDuration + 60) * 1000 },
);
