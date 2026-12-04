import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { syncRepos } from "@/lib/contribute/sync";
import { contributeTags } from "@/lib/contribute/tags";

// ~800 repos at 25 per GitHub call; the sync stops itself at 240s and resumes next run.
export const maxDuration = 300;

/**
 * Good-first-issue import, called by Vercel Cron (see vercel.json). Vercel sends
 * `Authorization: Bearer $CRON_SECRET`; anything else is rejected.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await syncRepos();
  revalidateTag(contributeTags.feed, "max");
  return Response.json(result);
}
