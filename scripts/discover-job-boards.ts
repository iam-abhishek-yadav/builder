// Finds public job boards (Greenhouse, Lever, Ashby, Workable, SmartRecruiters) for company names and
// says how many of each board's postings would land in the feed. Read-only: it adds nothing. Copy the
// useful ones into scripts/add-job-sources.ts, or add them in Studio.
//
//   NODE_OPTIONS=--conditions=react-server pnpm exec tsx --env-file=.env scripts/discover-job-boards.ts "Urban Company" Swiggy
//
// With no names, it checks the starter list below.
import { db } from "@/db";
import { jobSource } from "@/db/schema";
import { discoverBoards } from "@/lib/jobs/discover";

const STARTER = [
  "PhonePe", "Postman", "BrowserStack", "Swiggy", "Zepto", "Dream11", "Dream Sports", "Sprinklr", "Freshworks", "Chargebee",
  "Whatfix", "LeadSquared", "Capillary", "Darwinbox", "CleverTap", "MoEngage", "WebEngage", "Exotel", "Gupshup", "Yellow.ai",
  "Uniphore", "Fractal", "Tredence", "Zeotap", "LambdaTest", "Testsigma", "Appsmith", "ToolJet", "Hasura", "DevRev",
  "Rocketlane", "Everstage", "Zluri", "Sprinto", "Setu", "M2P", "Juspay", "Cashfree", "Pine Labs", "Jupiter",
  "Slice", "Navi", "Upstox", "INDmoney", "CoinDCX", "CoinSwitch", "Polygon", "Urban Company", "NoBroker", "Ixigo",
  "Delhivery", "Shadowfax", "Ather", "Practo", "PharmEasy", "HealthifyMe", "Cult", "Innovaccer", "Qure.ai", "Glean",
  "Rippling", "Unacademy", "upGrad", "Physics Wallah", "ShareChat", "Dailyhunt", "Nykaa", "Lenskart", "Cars24", "Spinny",
  "Licious", "Udaan", "Porter", "Rapido", "Acko", "Games24x7", "Khatabook", "Cohesity", "Confluent", "Cloudflare",
  "Datadog", "HashiCorp", "Harness", "Grafana Labs", "Cockroach Labs", "Redis", "Temporal", "Airtable", "Mixpanel", "Amplitude",
  "Figma", "Intercom", "Reddit", "Discord", "Pinterest", "Dropbox", "Lyft", "Affirm", "Brex", "Plaid",
  "Vercel", "PlanetScale", "Sigmoid", "Tiger Analytics", "Mindtickle", "Hotstar", "Jar", "Fi", "Groww", "Acceldata",
  "Ultrahuman", "Bharatpe", "Smallcase", "Zomato", "Blinkit", "Meesho", "Ola", "Myntra", "Visa", "ServiceNow",
];

async function main() {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : STARTER;
  const have = new Set((await db.select({ kind: jobSource.kind, token: jobSource.token }).from(jobSource)).map((s) => `${s.kind}:${s.token}`));
  const rows: string[] = [];
  // A few names at a time, to stay polite to the providers.
  for (let i = 0; i < names.length; i += 4) {
    const batch = names.slice(i, i + 4);
    const results = await Promise.all(batch.map(async (name) => ({ name, boards: await discoverBoards(name) })));
    for (const { name, boards } of results) {
      if (!boards.length) {
        console.log(`-      ${name}: no board found`);
        continue;
      }
      for (const b of boards) {
        const dup = have.has(`${b.kind}:${b.token}`) ? " (already added)" : "";
        console.log(`${b.fits ? "+" : " "} ${String(b.fits).padStart(4)}  ${name}: ${b.kind}/${b.token}, ${b.total} postings${dup}`);
        if (b.fits && !dup) rows.push(`  { kind: "${b.kind}", token: "${b.token}", company: "${name}" }, // ${b.fits} fit`);
      }
    }
  }
  console.log(`\nNew boards with jobs that fit (${rows.length}):\n${rows.join("\n")}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
