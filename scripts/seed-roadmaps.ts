// Loads the roadmaps in content/roadmaps/*.md into the database that .env points at.
// Each file has a small front matter block (title, slug, summary, featured) followed by the
// outline in the Studio format (see src/lib/roadmaps/outline.ts).
//
//   pnpm exec tsx --env-file=.env scripts/seed-roadmaps.ts [--check] [--publish] [slug ...]
//
// --check    only validate the files (outline errors, missing front matter); writes nothing.
// --publish  publish new roadmaps immediately. Without it they are inserted as drafts: publish
//            them in Studio, which also refreshes the page cache and notifies IndexNow.
//
// An existing roadmap with the same slug gets its title, summary, outline and featured flag
// replaced and keeps its status. Renamed steps reset readers' progress on those steps.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { roadmap, user } from "@/db/schema";
import { parseOutline } from "@/lib/roadmaps/outline";

type Doc = { file: string; title: string; slug: string; summary: string; featured: boolean; outline: string };

const DIR = join(process.cwd(), "content", "roadmaps");

function read(file: string): Doc {
  const raw = readFileSync(join(DIR, file), "utf8").replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta = Object.fromEntries(
    m[1].split("\n").map((l) => {
      const i = l.indexOf(":");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
  );
  for (const k of ["title", "slug", "summary"]) if (!meta[k]) throw new Error(`${file}: front matter needs "${k}"`);
  return { file, title: meta.title, slug: meta.slug, summary: meta.summary, featured: meta.featured === "true", outline: m[2].trim() + "\n" };
}

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes("--check");
  const publish = args.includes("--publish");
  const only = args.filter((a) => !a.startsWith("--"));

  const docs = readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .map(read)
    .filter((d) => only.length === 0 || only.includes(d.slug));

  let bad = false;
  for (const d of docs) {
    const parsed = parseOutline(d.outline);
    const problems = [...parsed.errors];
    if (d.summary.length < 20 || d.summary.length > 300) problems.push(`summary is ${d.summary.length} characters (20 to 300 allowed)`);
    if (d.title.length > 100) problems.push("title is over 100 characters");
    console.log(`${problems.length ? "✗" : "✓"} ${d.slug}: ${parsed.stages.length} stages, ${parsed.stepCount} steps`);
    for (const p of problems) console.log(`    ${p}`);
    bad ||= problems.length > 0;
  }
  if (bad) throw new Error("Fix the problems above first.");
  if (checkOnly) return;

  // The author is the author of an existing roadmap, else the oldest user (the site owner).
  const [existingAuthor] = await db.select({ id: roadmap.authorId }).from(roadmap).orderBy(desc(roadmap.createdAt)).limit(1);
  const [firstUser] = existingAuthor ? [] : await db.select({ id: user.id }).from(user).orderBy(user.createdAt).limit(1);
  const authorId = existingAuthor?.id ?? firstUser?.id;
  if (!authorId) throw new Error("No user to author the roadmaps: sign in once first.");

  for (const d of docs) {
    const [existing] = await db.select({ id: roadmap.id, status: roadmap.status }).from(roadmap).where(eq(roadmap.slug, d.slug)).limit(1);
    const fields = { title: d.title, summary: d.summary, outline: d.outline, featured: d.featured };
    if (existing) {
      await db.update(roadmap).set(fields).where(eq(roadmap.id, existing.id));
      console.log(`updated ${d.slug} (${existing.status})`);
    } else {
      await db.insert(roadmap).values({
        ...fields,
        slug: d.slug,
        authorId,
        status: publish ? "published" : "draft",
        publishedAt: publish ? new Date() : null,
      });
      console.log(`created ${d.slug} (${publish ? "published" : "draft"})`);
    }
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
