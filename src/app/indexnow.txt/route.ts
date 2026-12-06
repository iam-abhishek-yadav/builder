import { indexNowKey } from "@/lib/seo/indexnow";

/** IndexNow key file: search engines fetch it to confirm submissions come from this site. */
export function GET() {
  const key = indexNowKey();
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
