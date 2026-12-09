import "server-only";
import { and, count, desc, eq, gt, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { ossIssue, ossRepo, ossSavedRepo } from "@/db/schema";
import type { IssueFilters } from "./params";
import { contributeTags } from "./tags";

export const ISSUES_PAGE_SIZE = 30;
const FRESH_DAYS = 7;
/** Top picks shows at most this many issues per repo in each round. */
const PICKS_PER_REPO = 2;

const listFields = {
  id: ossIssue.id,
  number: ossIssue.number,
  title: ossIssue.title,
  url: ossIssue.url,
  labels: ossIssue.labels,
  kind: ossIssue.kind,
  comments: ossIssue.comments,
  taken: ossIssue.taken,
  openedAt: ossIssue.openedAt,
  firstSeenAt: ossIssue.firstSeenAt,
  repoId: ossRepo.id,
  owner: ossRepo.owner,
  repo: ossRepo.name,
  language: ossRepo.language,
  stars: ossRepo.stars,
  lastHumanActivityAt: ossRepo.lastHumanActivityAt,
};

/** Dates as strings keep cached values simple to serialize. */
const serialize = <R extends { openedAt: Date; firstSeenAt: Date; lastHumanActivityAt: Date | null }>(r: R) => ({
  ...r,
  openedAt: r.openedAt.toISOString(),
  firstSeenAt: r.firstSeenAt.toISOString(),
  lastHumanActivityAt: r.lastHumanActivityAt?.toISOString() ?? null,
});

export type IssueListItem = Awaited<ReturnType<typeof getIssues>>["issues"][number];

const live = and(eq(ossRepo.enabled, true), eq(ossRepo.status, "active"));

type FacetKey = "lang" | "kind" | "fresh" | "taken";

/** WHERE clause for listed issues, optionally ignoring one facet (for its counts). */
function issueWhere(filters: Omit<IssueFilters, "page">, omit?: FacetKey) {
  const conditions: (SQL | undefined)[] = [live];
  if (!filters.taken && omit !== "taken") conditions.push(eq(ossIssue.taken, false));
  if (filters.lang && omit !== "lang") conditions.push(eq(ossRepo.languageSlug, filters.lang));
  if (filters.kind && omit !== "kind") conditions.push(eq(ossIssue.kind, filters.kind));
  if (filters.fresh && omit !== "fresh") conditions.push(sql`${ossIssue.openedAt} >= now() - make_interval(days => ${FRESH_DAYS})`);
  if (filters.q) {
    const pattern = `%${filters.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(or(ilike(ossIssue.title, pattern), ilike(ossRepo.fullName, pattern), ilike(ossRepo.description, pattern)));
  }
  return and(...conditions);
}

/**
 * Newest first. Top picks (the default) sorts by round first: each repo's 2 newest issues,
 * then its next 2, and so on, so one busy repo can't fill a page. Nothing is hidden.
 */
function issueOrder(sort: IssueFilters["sort"]) {
  const newest = [desc(ossIssue.openedAt), ossIssue.id];
  if (sort === "new") return newest;
  const round = sql`(row_number() over (partition by ${ossIssue.repoId} order by ${ossIssue.openedAt} desc, ${ossIssue.id}) - 1) / ${sql.raw(String(PICKS_PER_REPO))}`;
  return [round, ...newest];
}

/** One page of issues matching the filters, in the chosen order. */
export async function getIssues(filters: IssueFilters) {
  "use cache";
  cacheTag(contributeTags.feed);
  cacheLife("hours");

  const where = issueWhere(filters);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select(listFields)
      .from(ossIssue)
      .innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id))
      .where(where)
      .orderBy(...issueOrder(filters.sort))
      .limit(ISSUES_PAGE_SIZE)
      .offset((filters.page - 1) * ISSUES_PAGE_SIZE),
    db.select({ total: count() }).from(ossIssue).innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id)).where(where),
  ]);
  return { issues: rows.map(serialize), total };
}

/**
 * Counts for each filter option. Each facet ignores its own selection, so the numbers show
 * what picking that option would give with the other filters kept.
 */
export async function getIssueFacets(filters: Omit<IssueFilters, "page">) {
  "use cache";
  cacheTag(contributeTags.feed);
  cacheLife("hours");

  const from = () => db.select({ n: count() }).from(ossIssue).innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id));
  const [langs, kinds, [fresh], [withTaken]] = await Promise.all([
    db
      .select({ slug: ossRepo.languageSlug, name: sql<string>`min(${ossRepo.language})`, n: count() })
      .from(ossIssue)
      .innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id))
      .where(and(issueWhere(filters, "lang"), sql`${ossRepo.languageSlug} is not null`))
      .groupBy(ossRepo.languageSlug)
      .orderBy(desc(count())),
    db
      .select({ key: ossIssue.kind, n: count() })
      .from(ossIssue)
      .innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id))
      .where(issueWhere(filters, "kind"))
      .groupBy(ossIssue.kind),
    from().where(and(issueWhere(filters, "fresh"), sql`${ossIssue.openedAt} >= now() - make_interval(days => ${FRESH_DAYS})`)),
    from().where(issueWhere(filters, "taken")),
  ]);
  return {
    languages: langs.map((l) => ({ slug: l.slug!, name: l.name, count: Number(l.n) })),
    kind: Object.fromEntries(kinds.map((k) => [k.key, Number(k.n)])) as Record<string, number>,
    fresh: Number(fresh.n),
    /** Matching issues if taken ones were included. */
    withTaken: Number(withTaken.n),
  };
}

/** Headline numbers. */
export async function getContributeStats() {
  "use cache";
  cacheTag(contributeTags.feed);
  cacheLife("hours");

  const [row] = await db
    .select({
      open: sql<number>`count(*) filter (where not ${ossIssue.taken})::int`,
      repos: sql<number>`count(distinct ${ossRepo.id})::int`,
    })
    .from(ossIssue)
    .innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id))
    .where(live);
  return row;
}

/** The display name for a language slug, or null when no listed issue uses it. */
export async function getLanguageName(slug: string) {
  "use cache";
  cacheTag(contributeTags.feed);
  cacheLife("hours");

  const [row] = await db.select({ name: ossRepo.language }).from(ossRepo).where(eq(ossRepo.languageSlug, slug)).limit(1);
  return row?.name ?? null;
}

// ---- Viewer state (per user, uncached; render inside <Suspense>). ----

export async function getSavedRepoIds(userId: string) {
  const rows = await db.select({ id: ossSavedRepo.repoId }).from(ossSavedRepo).where(eq(ossSavedRepo.userId, userId));
  return rows.map((r) => r.id);
}

/** The viewer's saved repos, each with its open (untaken) issues and how many are new since they last looked. */
export async function getSavedFeed(userId: string) {
  const repos = await db
    .select({
      id: ossRepo.id,
      owner: ossRepo.owner,
      name: ossRepo.name,
      description: ossRepo.description,
      language: ossRepo.language,
      stars: ossRepo.stars,
      status: ossRepo.status,
      enabled: ossRepo.enabled,
      lastHumanActivityAt: ossRepo.lastHumanActivityAt,
      seenAt: ossSavedRepo.seenAt,
    })
    .from(ossSavedRepo)
    .innerJoin(ossRepo, eq(ossSavedRepo.repoId, ossRepo.id))
    .where(eq(ossSavedRepo.userId, userId))
    .orderBy(desc(ossSavedRepo.createdAt));
  if (!repos.length) return { repos: [], issues: [] as (IssueListItem & { isNew: boolean })[] };

  const issues = await db
    .select(listFields)
    .from(ossIssue)
    .innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id))
    .where(and(live, eq(ossIssue.taken, false), inArray(ossIssue.repoId, repos.map((r) => r.id))))
    .orderBy(desc(ossIssue.firstSeenAt), desc(ossIssue.openedAt))
    .limit(200);

  const seen = new Map(repos.map((r) => [r.id, r.seenAt.getTime()]));
  const items = issues.map((i) => ({ ...serialize(i), isNew: i.firstSeenAt.getTime() > (seen.get(i.repoId) ?? 0) }));
  return {
    repos: repos.map((r) => ({
      ...r,
      lastHumanActivityAt: r.lastHumanActivityAt?.toISOString() ?? null,
      seenAt: r.seenAt.toISOString(),
      newCount: items.filter((i) => i.repoId === r.id && i.isNew).length,
      openCount: items.filter((i) => i.repoId === r.id).length,
    })),
    issues: items,
  };
}

/** New issues across the viewer's saved repos since they last looked (for the Saved tab badge). */
export async function getSavedNewCount(userId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(ossIssue)
    .innerJoin(ossRepo, eq(ossIssue.repoId, ossRepo.id))
    .innerJoin(ossSavedRepo, and(eq(ossSavedRepo.repoId, ossRepo.id), eq(ossSavedRepo.userId, userId)))
    .where(and(live, eq(ossIssue.taken, false), gt(ossIssue.firstSeenAt, ossSavedRepo.seenAt)));
  return Number(row.n);
}

// ---- Studio (admin only; callers must check requireAdmin first). Uncached. ----

export async function listReposForStudio() {
  return db.select().from(ossRepo).orderBy(ossRepo.status, desc(ossRepo.issueCount), ossRepo.fullName);
}
