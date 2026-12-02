import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { syncAllSources } from "@/lib/jobs/sync";
import { jobsTags } from "@/lib/jobs/tags";

// Each company board takes a second or two; leave room for a long list.
export const maxDuration = 300;

/**
 * Daily job import, called by Vercel Cron (see vercel.json). Vercel sends
 * `Authorization: Bearer $CRON_SECRET`; anything else is rejected.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await syncAllSources();
  revalidateTag(jobsTags.feed, "max");
  return Response.json(result);
}
