// Adds hand-written questions to the database that .env points at. Questions are matched by
// target and prompt, so running it twice changes nothing; an edited prompt is added as new.
//
//   NODE_OPTIONS=--conditions=react-server pnpm exec tsx --env-file=.env --env-file=.env.local scripts/seed-questions.ts [--check] [--publish]
//
// --check    only print what would be added; writes nothing.
// --publish  publish new questions immediately. Without it they are drafts, to review in Studio.
//
// Article pages cache their questions for hours: save one question in Studio to refresh at once.
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { article, question, type QuestionKind } from "@/db/schema";

type Seed = { kind: QuestionKind; skill: string; prompt: string; choices: string[]; answer: number; explanation: string };

/** Questions per article slug. The right choice is `choices[answer]`. */
const byArticle: Record<string, Seed[]> = {
  "design-a-url-shortener": [
    {
      kind: "mcq",
      skill: "APIs",
      prompt: "Opening a short link answers with a redirect. Why 302 and not 301?",
      choices: [
        "A 302 is faster because it has no response body",
        "A 301 is cached by the browser, so later clicks skip the service and expiry, changed targets and click counts stop working",
        "Some mobile browsers don't follow a 301",
        "A 302 lets the browser cache the long URL forever, so the service gets less traffic",
      ],
      answer: 1,
      explanation:
        "A 301 says “moved for good”, so the browser remembers it and never asks again. A 302 brings every click back to the service, which is what keeps expiry, edits and the click log possible.",
    },
    {
      kind: "spot_pattern",
      skill: "System design",
      prompt:
        "Several create servers must hand out short codes that never collide, without checking the database before each insert. Which approach fits?",
      choices: [
        "Hash the long URL and keep the first six characters",
        "Give every server its own in-memory counter starting at 1",
        "One shared Redis counter: each server takes a block of numbers with INCRBY and encodes them in base62",
        "Generate six random characters and look them up in Postgres before inserting",
      ],
      answer: 2,
      explanation:
        "A shared counter can't issue the same number twice, so codes never clash before the insert. Hashing and random codes can collide and lean on the database to notice; separate counters issue the same codes on every server.",
    },
    {
      kind: "scale_break",
      skill: "Databases",
      prompt: "Each redirect runs UPDATE links SET clicks = clicks + 1 WHERE code = … before answering. One link goes viral. What breaks first?",
      choices: [
        "Every request waits for the lock on that one row, so redirects queue up and slow down",
        "Postgres runs out of disk space",
        "Six-character base62 codes run out",
        "Redis evicts the hot key",
      ],
      answer: 0,
      explanation:
        "Thousands of requests a second all write the same row, and each waits for the one before it. Append the click to a queue, return the 302 at once, and let a worker total the counts a few minutes later.",
    },
    {
      kind: "scale_break",
      skill: "Caching",
      prompt: "A viral link's redirect is served from a CDN edge that keeps copies for 24 hours. Then you must disable the link after an abuse report. What goes wrong?",
      choices: [
        "The CDN starts returning 404 for every short link",
        "The Postgres primary fails over",
        "The Redis counter resets and hands out old codes",
        "The edge keeps returning the redirect until its copy expires, so the link stays live for up to a day",
      ],
      answer: 3,
      explanation:
        "Deleting the row and the Redis key doesn't reach the edge's copy. Keep the edge lifetime near a minute for anything you may need to kill, and only send the hottest links there.",
    },
    {
      kind: "mcq",
      skill: "System design",
      prompt: "The service sees 20 million opens a day. About how many reads a second is that on average?",
      choices: ["About 2,300", "About 230", "About 23", "About 20,000"],
      answer: 1,
      explanation:
        "20,000,000 ÷ 86,400 seconds ≈ 230 a second. A busy stretch runs about ten times the average, roughly 2,300 a second: one Postgres with a cache in front handles it.",
    },
  ],
};

async function main() {
  const check = process.argv.includes("--check");
  const publish = process.argv.includes("--publish");

  for (const [slug, seeds] of Object.entries(byArticle)) {
    const [a] = await db.select({ id: article.id, authorId: article.authorId }).from(article).where(eq(article.slug, slug)).limit(1);
    if (!a) {
      console.log(`skip   ${slug}: no article with that slug`);
      continue;
    }
    const existing = await db
      .select({ prompt: question.prompt, position: question.position })
      .from(question)
      .where(and(eq(question.targetType, "article"), eq(question.targetKey, a.id)))
      .orderBy(asc(question.position));
    let position = existing.reduce((m, q) => Math.max(m, q.position + 1), 0);
    for (const s of seeds) {
      if (existing.some((q) => q.prompt === s.prompt)) {
        console.log(`exists ${slug}: ${s.prompt.slice(0, 60)}…`);
        continue;
      }
      console.log(`${check ? "would add" : "add   "} ${slug}: ${s.prompt.slice(0, 60)}…`);
      if (check) continue;
      await db.insert(question).values({
        kind: s.kind,
        targetType: "article",
        targetKey: a.id,
        prompt: s.prompt,
        choices: s.choices,
        answerIndex: s.answer,
        explanation: s.explanation,
        skill: s.skill,
        position: position++,
        status: publish ? "published" : "draft",
        authorId: a.authorId,
      });
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
