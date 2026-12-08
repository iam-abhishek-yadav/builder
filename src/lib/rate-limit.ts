import "server-only";

import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { actionRate } from "@/db/schema";

const HOUR = 60 * 60 * 1000;

/** Feedback votes (Yes or No) from one network in an hour. A study session fits; a script does not. */
export const FEEDBACK_VOTES_PER_HOUR = 60;
/** Optional "No" notes from one network in an hour. Notes are what fill Studio. */
export const FEEDBACK_NOTES_PER_HOUR = 10;
/** Comments one account can post in an hour. */
export const COMMENTS_PER_HOUR = 5;

/**
 * Counts one attempt in the current window. Returns false when the bucket is already
 * at `limit` (the attempt is still recorded, capped at limit + 1, so a flood cannot
 * grow the counter without bound).
 */
export async function consumeRate(bucket: string, limit: number, windowMs = HOUR): Promise<boolean> {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const [row] = await db
    .insert(actionRate)
    .values({ bucket, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: actionRate.bucket,
      set: {
        windowStart,
        // Old row's window decides: same window increments (capped), a new window starts at 1.
        count: sql`case when action_rate.window_start = ${windowStart} then least(action_rate.count + 1, ${limit + 1}) else 1 end`,
      },
    })
    .returning({ count: actionRate.count });
  return row.count <= limit;
}

/**
 * Client address for rate limits. `x-real-ip` is set by Vercel and is not taken from
 * the request's own forwarding header. Local dev has neither, and shares one bucket.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const real = h.get("x-real-ip")?.trim() ?? "";
  if (isIp(real)) return real;
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (isIp(forwarded)) return forwarded;
  return "local";
}

function isIp(value: string) {
  return value.length > 0 && value.length <= 64 && /^[0-9a-fA-F:.]+$/.test(value);
}
