// Loads the articles in content/articles/*.md into the database that .env points at.
// Each file has a front matter block (title, slug, topic, summary, tags, sourceName, sourceUrl,
// featured) followed by the Markdown body.
//
//   NODE_OPTIONS=--conditions=react-server pnpm exec tsx --env-file=.env --env-file=.env.local scripts/seed-articles.ts [--check] [--publish] [slug ...]
//
// --check    only validate the files; writes nothing.
// --publish  publish new articles immediately. Without it they are inserted as drafts.
//
// An existing article with the same slug gets every field from its file replaced and keeps its
// status and publish date. Pages are cached for hours: save the article once in Studio to
// refresh it at once.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { article, topic, user } from "@/db/schema";
import { readingMinutes } from "@/lib/learn/markdown";

type Doc = {
  file: string;
  title: string;
  slug: string;
  topic: string;
  summary: string;
  tags: string[];
  sourceName: string | null;
  sourceUrl: string | null;
  featured: boolean;
  body: string;
};

const DIR = join(process.cwd(), "content", "articles");

function read(file: string): Doc {
  const raw = readFileSync(join(DIR, file), "utf8").replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta: Record<string, string> = Object.fromEntries(
    m[1].split("\n").map((l) => {
      const i = l.indexOf(":");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
  );
  return {
    file,
    title: meta.title ?? "",
    slug: meta.slug ?? "",
    topic: meta.topic ?? "",
    summary: meta.summary ?? "",
    tags: (meta.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
    sourceName: meta.sourceName || null,
    sourceUrl: meta.sourceUrl || null,
    featured: meta.featured === "true",
    body: m[2].trim(),
  };
}

function problems(d: Doc, topics: Set<string>) {
  const out: string[] = [];
  if (!d.title) out.push("missing title");
  if (!/^[a-z0-9-]+$/.test(d.slug)) out.push("slug must be lowercase letters, digits and dashes");
  if (`${d.slug}.md` !== d.file) out.push(`file name should be ${d.slug}.md`);
  if (!topics.has(d.topic)) out.push(`unknown topic "${d.topic}"`);
  if (!d.summary) out.push("missing summary");
  if (!d.body) out.push("empty body");
  if (d.sourceUrl && !URL.canParse(d.sourceUrl)) out.push("sourceUrl is not a URL");
  if (d.topic === "case-study" && !d.sourceUrl) out.push("case studies need a sourceUrl");
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes("--check");
  const publish = args.includes("--publish");
  const only = new Set(args.filter((a) => !a.startsWith("--")));

  const files = readdirSync(DIR).filter((f) => f.endsWith(".md") && (!only.size || only.has(f.replace(/\.md$/, ""))));
  const docs = files.map(read);
  const topicRows = await db.select({ id: topic.id, slug: topic.slug }).from(topic);
  const topicIds = new Map(topicRows.map((t) => [t.slug, t.id]));

  let bad = false;
  for (const d of docs) {
    const found = problems(d, new Set(topicIds.keys()));
    console.log(`${found.length ? "✗" : "✓"} ${d.slug}: ${readingMinutes(d.body)} min, ${d.tags.length} tags`);
    for (const p of found) console.log(`    ${p}`);
    bad ||= found.length > 0;
  }
  if (bad) throw new Error("Fix the problems above first.");
  if (checkOnly) return;

  // The author of new articles is the author of an existing one, else the oldest user (the site owner).
  const [existingAuthor] = await db.select({ id: article.authorId }).from(article).orderBy(desc(article.createdAt)).limit(1);
  const [firstUser] = existingAuthor ? [] : await db.select({ id: user.id }).from(user).orderBy(user.createdAt).limit(1);
  const authorId = existingAuthor?.id ?? firstUser?.id;
  if (!authorId) throw new Error("No user to author the articles: sign in once first.");

  for (const d of docs) {
    const fields = {
      title: d.title,
      summary: d.summary,
      topicId: topicIds.get(d.topic)!,
      tags: d.tags,
      body: d.body,
      sourceUrl: d.sourceUrl,
      sourceName: d.sourceName,
      featured: d.featured,
      readingMinutes: readingMinutes(d.body),
    };
    const [existing] = await db.select({ id: article.id, status: article.status }).from(article).where(eq(article.slug, d.slug)).limit(1);
    if (existing) {
      await db.update(article).set(fields).where(eq(article.id, existing.id));
      console.log(`updated ${d.slug} (${existing.status})`);
    } else {
      await db.insert(article).values({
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

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
