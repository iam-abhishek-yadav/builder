// Adds job sources that Studio's form doesn't offer (big-company career sites), then syncs them.
// Sources already in the database are not added twice, only re-synced. Pass company names to
// handle just those (e.g. `... scripts/add-job-sources.ts Microsoft`). Writes to whichever database .env points at.
//
//   NODE_OPTIONS=--conditions=react-server pnpm exec tsx --env-file=.env --env-file=.env.local scripts/add-job-sources.ts
//
// Token formats:
//   amazon     country code to search on amazon.jobs, e.g. "IND"
//   eightfold  "<career host>@<company domain>", e.g. "apply.careers.microsoft.com@microsoft.com"
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { jobSource, type JobSourceKind } from "@/db/schema";
import { syncSource } from "@/lib/jobs/sync";

const sources: { kind: JobSourceKind; token: string; company: string }[] = [
  { kind: "amazon", token: "IND", company: "Amazon" },
  { kind: "eightfold", token: "explore.jobs.netflix.net@netflix.com", company: "Netflix" },
  { kind: "eightfold", token: "apply.careers.microsoft.com@microsoft.com", company: "Microsoft" },
];

async function main() {
  const only = process.argv.slice(2).map((a) => a.toLowerCase());
  for (const s of sources.filter((x) => !only.length || only.includes(x.company.toLowerCase()))) {
    const [existing] = await db
      .select()
      .from(jobSource)
      .where(and(eq(jobSource.kind, s.kind), eq(jobSource.token, s.token)))
      .limit(1);
    const source = existing ?? (await db.insert(jobSource).values(s).returning())[0];
    console.log(`${existing ? "exists" : "added "}  ${s.company} (${s.kind}: ${s.token}), syncing…`);
    const result = await syncSource(source);
    console.log(result.ok ? `        ${result.kept} of ${result.fetched} jobs fit the feed` : `        sync failed: ${result.error}`);
  }
  console.log("Done. The live /jobs page picks these up on its next cache refresh, or use Studio → Jobs → Sync all.");
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
