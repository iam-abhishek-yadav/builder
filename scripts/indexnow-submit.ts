// Submits every URL in the live sitemap to IndexNow (Bing, Yandex, Seznam, Naver…) in one go.
// Run once after the first deploy with INDEXNOW_KEY set, or after big changes such as new DSA
// pages; day-to-day publishes notify on their own (src/lib/seo/indexnow.ts).
//
//   pnpm exec tsx --env-file=.env --env-file=.env.local scripts/indexnow-submit.ts
//
// Pass paths to submit only those, e.g. `... scripts/indexnow-submit.ts /learn/dsa /practice/blind-75`.
// Needs the same INDEXNOW_KEY as production, already live at https://www.builderonline.site/indexnow.txt.

export {};

const SITE = "https://www.builderonline.site";
const key = process.env.INDEXNOW_KEY?.trim();
if (!key) throw new Error("Set INDEXNOW_KEY (the same value as in production).");

const live = await fetch(`${SITE}/indexnow.txt`).then((r) => (r.ok ? r.text() : ""));
if (live.trim() !== key) throw new Error(`${SITE}/indexnow.txt doesn't serve this key yet: deploy with INDEXNOW_KEY set first.`);

const args = process.argv.slice(2);
const urls = args.length
  ? args.map((p) => (p.startsWith("http") ? p : `${SITE}${p}`))
  : [...(await fetch(`${SITE}/sitemap.xml`).then((r) => r.text())).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation: `${SITE}/indexnow.txt`, urlList: urls }),
});
// 200 = accepted, 202 = accepted while the key is being verified; 403/422 = key or URL problem.
console.log(`Submitted ${urls.length} URL(s): HTTP ${res.status} ${res.statusText}`);
if (!res.ok) console.log(await res.text());
