// Adds the /contribute repo list: our hand-picked repos (lib/contribute/curated.ts) plus
// goodfirstissue.dev's list (MIT), then syncs them. Repos already in the database are left
// as they are, so this is safe to re-run to pick up repos newly added to either list.
// Writes to whichever database .env points at; needs GITHUB_TOKEN (in .env.local).
//
//   NODE_OPTIONS=--conditions=react-server pnpm exec tsx --env-file=.env --env-file=.env.local scripts/seed-contribute-repos.ts
//
// Pass --no-sync to only add the rows (the daily cron or Studio's "Sync all" picks them up).
import { db } from "@/db";
import { ossRepo } from "@/db/schema";
import { curatedRepos, GOODFIRSTISSUE_LIST_URL } from "@/lib/contribute/curated";
import { isValidRepoRef } from "@/lib/contribute/github";
import { syncRepos } from "@/lib/contribute/sync";

async function main() {
  const res = await fetch(GOODFIRSTISSUE_LIST_URL);
  if (!res.ok) throw new Error(`Couldn't download goodfirstissue.dev's list: ${res.status}`);
  const gfi = [...(await res.text()).matchAll(/['"]github\.com\/([^/'"]+)\/([^/'"]+)['"]/g)].map((m) => `${m[1]}/${m[2]}`);

  const rows = new Map<string, { fullName: string; owner: string; name: string; source: "curated" | "goodfirstissue" }>();
  for (const [list, source] of [
    [curatedRepos, "curated"],
    [gfi, "goodfirstissue"],
  ] as const) {
    for (const full of list) {
      const [owner, name] = full.split("/");
      const key = full.toLowerCase();
      if (!isValidRepoRef({ owner, name }) || rows.has(key)) continue;
      rows.set(key, { fullName: key, owner, name, source });
    }
  }

  const values = [...rows.values()];
  let added = 0;
  for (let i = 0; i < values.length; i += 500) {
    const inserted = await db.insert(ossRepo).values(values.slice(i, i + 500)).onConflictDoNothing().returning({ id: ossRepo.id });
    added += inserted.length;
  }
  console.log(`${values.length} repos in the lists (${curatedRepos.length} curated, ${gfi.length} from goodfirstissue.dev); ${added} new.`);

  if (process.argv.includes("--no-sync")) return;
  console.log("Syncing with GitHub (a few minutes)…");
  const r = await syncRepos();
  console.log(`Synced ${r.repos} repos: ${r.active} active, ${r.issues} open issues kept, ${r.failed} failed.`);
  if (r.skipped) console.log(`${r.skipped} repos didn't fit in the time budget; run again (or wait for the cron) to sync them.`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
