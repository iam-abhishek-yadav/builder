import "server-only";
import type { JobSourceKind } from "@/db/schema";
import { classifyLocation, classifyRole } from "./classify";
import { JOB_MAX_AGE_DAYS } from "./queries";
import { providers, type RawJob } from "./providers";

/** Providers whose boards are named after the company, so a name can be guessed. */
const GUESSABLE = ["greenhouse", "lever", "ashby", "workable", "smartrecruiters"] as const;

/** URLs that answer 2xx only when a board by that name exists. */
const exists: Record<(typeof GUESSABLE)[number], (t: string) => { url: string; ok: (data: unknown) => boolean }> = {
  greenhouse: (t) => ({ url: `https://boards-api.greenhouse.io/v1/boards/${t}`, ok: (d) => Boolean((d as { name?: string }).name) }),
  lever: (t) => ({ url: `https://api.lever.co/v0/postings/${t}?mode=json&limit=1`, ok: (d) => Array.isArray(d) }),
  ashby: (t) => ({ url: `https://api.ashbyhq.com/posting-api/job-board/${t}`, ok: (d) => Array.isArray((d as { jobs?: unknown }).jobs) }),
  workable: (t) => ({ url: `https://apply.workable.com/api/v1/widget/accounts/${t}`, ok: (d) => Array.isArray((d as { jobs?: unknown }).jobs) }),
  // SmartRecruiters answers for any name, so only a company with postings counts as found.
  smartrecruiters: (t) => ({
    url: `https://api.smartrecruiters.com/v1/companies/${t}/postings?limit=1`,
    ok: (d) => ((d as { totalFound?: number }).totalFound ?? 0) > 0,
  }),
};

/** Board names a company might use: "Urban Company" → urbancompany, urban-company, urbancompanyhq… */
export function guessTokens(name: string) {
  const words = name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s.-]/g, "")
    .split(/[\s.-]+/)
    .filter(Boolean);
  const joined = words.join("");
  const base = [joined, words.join("-"), words[0]];
  const out = new Set<string>();
  for (const b of base) for (const suffix of ["", "hq", "india", "tech", "inc", "careers", "jobs"]) if (b) out.add(b + suffix);
  return [...out];
}

/** Whether an imported posting would be kept by the sync (tech role, open to India, recent). */
export function fitsFeed(r: RawJob) {
  if (r.postedAt.getTime() < Date.now() - JOB_MAX_AGE_DAYS * 86_400_000) return false;
  return Boolean(classifyRole(r.title)) && classifyLocation({ text: r.location, remote: r.remote, countries: r.countries }).eligible;
}

export type Discovered = { kind: JobSourceKind; token: string; total: number; fits: number };

/** Boards found for a company name, with how many of their postings would land in the feed. */
export async function discoverBoards(name: string): Promise<Discovered[]> {
  const found: { kind: (typeof GUESSABLE)[number]; token: string }[] = [];
  await Promise.all(
    GUESSABLE.map(async (kind) => {
      for (const token of guessTokens(name)) {
        const { url, ok } = exists[kind](token);
        try {
          const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
          if (res.ok && ok(await res.json())) {
            found.push({ kind, token });
            return; // First matching name per provider is enough.
          }
        } catch {
          // Not found, or not JSON: try the next name.
        }
      }
    }),
  );
  return Promise.all(
    found.map(async ({ kind, token }) => {
      try {
        const raw = (await providers[kind].fetch(token)).filter((r): r is RawJob => !("known" in r));
        return { kind, token, total: raw.length, fits: raw.filter(fitsFeed).length };
      } catch {
        return { kind, token, total: 0, fits: 0 };
      }
    }),
  );
}
