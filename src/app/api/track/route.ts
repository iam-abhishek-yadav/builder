import { auth } from "@clerk/nextjs/server";
import { after, type NextRequest } from "next/server";
import { z } from "zod";
import { getOrCreateVisitorId } from "@/lib/feedback/visitor";
import { recordEvent } from "@/lib/metrics/track";
import { clientIp, consumeRate } from "@/lib/rate-limit";

const TRACK_PER_HOUR = 120;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;

const body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("article_read"), path: z.string().max(200).regex(/^\/learn\/[a-z0-9-]+$/) }),
  z.object({ kind: z.literal("job_opened"), path: z.string().max(300).regex(/^\/jobs\/[a-z0-9-]+$/) }),
]);

/** Page-view events sent by <TrackView> from pages that are otherwise cached. */
export async function POST(req: NextRequest) {
  if (BOT.test(req.headers.get("user-agent") ?? "")) return new Response(null, { status: 204 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  if (!(await consumeRate(`track:${await clientIp()}`, TRACK_PER_HOUR))) return new Response(null, { status: 429 });

  const { userId } = await auth();
  const visitorId = await getOrCreateVisitorId();
  after(() => recordEvent({ kind: parsed.data.kind, userId, visitorId, target: parsed.data.path }));
  return new Response(null, { status: 204 });
}
