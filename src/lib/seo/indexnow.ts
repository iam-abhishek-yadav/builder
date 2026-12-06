import "server-only";
import { after } from "next/server";
import { SITE_URL } from "./site";

/**
 * IndexNow: tells Bing (and Yandex, Seznam, Naver…) the moment a public URL is added, changed or
 * removed, instead of waiting for a recrawl. The key is public by design: it is served at
 * /indexnow.txt so the engines can confirm the site owns it.
 */
export const indexNowKey = () => {
  const key = process.env.INDEXNOW_KEY?.trim();
  return key && /^[a-zA-Z0-9-]{8,128}$/.test(key) ? key : null;
};

export const INDEXNOW_KEY_PATH = "/indexnow.txt";

/** Submit absolute URLs now. Returns the HTTP status (200/202 = accepted), or null when not configured. */
export async function submitToIndexNow(urls: string[]): Promise<number | null> {
  const key = indexNowKey();
  if (!key || urls.length === 0) return null;
  const host = new URL(SITE_URL).host;
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, keyLocation: `${SITE_URL}${INDEXNOW_KEY_PATH}`, urlList: urls.slice(0, 10_000) }),
  });
  return res.status;
}

/**
 * Queue paths (e.g. "/learn/my-post") to submit after the response is sent, so a publish never
 * waits on, or fails because of, the search engines. Only production deploys submit: preview and
 * local URLs are not the public site.
 */
export function notifyIndexNow(paths: (string | null | undefined | false)[]) {
  if (process.env.VERCEL_ENV !== "production" || !indexNowKey()) return;
  const urls = [...new Set(paths.filter((p): p is string => Boolean(p)))].map((p) => `${SITE_URL}${p}`);
  if (urls.length === 0) return;
  after(async () => {
    try {
      const status = await submitToIndexNow(urls);
      if (status && status >= 300) console.warn(`IndexNow rejected ${urls.length} URL(s): HTTP ${status}`);
    } catch (e) {
      console.warn("IndexNow submission failed", e);
    }
  });
}
