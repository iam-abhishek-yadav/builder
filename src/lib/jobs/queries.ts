import "server-only";
import {
  and,
  arrayContains,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { job, jobSource, type JobLevel, type JobRole } from "@/db/schema";
import { jobExperience, type JobExperienceKey } from "./classify";
import { jobsTags } from "./tags";

export const JOBS_PAGE_SIZE = 30;
/** Top picks shows at most this many roles per company in each round. */
const PICKS_PER_COMPANY = 3;

export type JobFilters = {
  role?: JobRole;
  level?: JobLevel;
  /** Years-of-experience bucket, from jobExperience. */
  exp?: JobExperienceKey;
  /** A city key from jobCities, or "remote". */
  where?: string;
  q?: string;
  /** Exact company name (any case), for company pages. */
  company?: string;
  /** "new" is pure newest-first. Unset is Top picks: newest first, with each company's roles spread out. */
  sort?: "new";
  page: number;
};

const listFields = {
  id: job.id,
  title: job.title,
  company: job.company,
  location: job.location,
  remote: job.remote,
  role: job.role,
  level: job.level,
  salary: job.salary,
  note: job.note,
  applyUrl: job.applyUrl,
  postedAt: job.postedAt,
  deadline: job.deadline,
  featured: job.featured,
  experienceYears: job.experienceYears,
};

type FacetKey = "role" | "level" | "where" | "exp";

/**
 * The experience bucket a job falls in (SQL), or null when the posting doesn't say. The bounds are
 * inlined (they're constants) so GROUP BY can match the same expression in the select list.
 */
const expBucket = sql<string | null>`case
  ${sql.raw(
    jobExperience
      .map((b) =>
        b.max === null
          ? `when "job"."experience_years" >= ${b.min} then '${b.key}'`
          : `when "job"."experience_years" between ${b.min} and ${b.max} then '${b.key}'`,
      )
      .join(" "),
  )}
  when ${job.experienceYears} is null and ${job.level} in ('intern', 'entry') then '0-1'
end`;

/** WHERE clause for open jobs matching the filters, optionally ignoring one facet (for its counts). */
/** Jobs stay listed for 30 days after posting (or until a later application deadline). */
export const JOB_MAX_AGE_DAYS = 30;
const fresh = sql`(${job.postedAt} >= now() - make_interval(days => ${JOB_MAX_AGE_DAYS}) or ${job.deadline} >= now())`;

function jobWhere(filters: Omit<JobFilters, "page">, omit?: FacetKey) {
  const conditions: SQL[] = [eq(job.status, "open"), fresh];
  if (filters.role && omit !== "role")
    conditions.push(eq(job.role, filters.role));
  if (filters.level && omit !== "level")
    conditions.push(eq(job.level, filters.level));
  if (filters.exp && omit !== "exp") conditions.push(sql`${expBucket} = ${filters.exp}`);
  if (omit !== "where") {
    if (filters.where === "remote") conditions.push(eq(job.remote, true));
    else if (filters.where)
      conditions.push(arrayContains(job.cities, [filters.where]));
  }
  if (filters.company) conditions.push(sql`lower(${job.company}) = lower(${filters.company})`);
  if (filters.q) {
    const pattern = `%${filters.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(
      or(ilike(job.title, pattern), ilike(job.company, pattern))!,
    );
  }
  return and(...conditions);
}

/**
 * Featured first, then newest. Top picks (the default) adds rounds: each company's 3 newest
 * roles, then its next 3, and so on, so one big employer can't fill a page. Nothing is hidden.
 */
function jobOrder(sort: JobFilters["sort"]) {
  const newest = [desc(job.featured), desc(job.postedAt), job.id];
  if (sort === "new") return newest;
  const round = sql`(row_number() over (partition by lower(${job.company}) order by ${job.postedAt} desc, ${job.id}) - 1) / ${sql.raw(String(PICKS_PER_COMPANY))}`;
  return [desc(job.featured), round, desc(job.postedAt), job.id];
}

/** One page of open jobs matching the filters, in the chosen order. */
export async function getJobs(filters: JobFilters) {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  const where = jobWhere(filters);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select(listFields)
      .from(job)
      .where(where)
      .orderBy(...jobOrder(filters.sort))
      .limit(JOBS_PAGE_SIZE)
      .offset((filters.page - 1) * JOBS_PAGE_SIZE),
    db.select({ total: count() }).from(job).where(where),
  ]);
  // Plain strings keep the cached value simple to serialize.
  const jobs = rows.map((r) => ({
    ...r,
    postedAt: r.postedAt.toISOString(),
    deadline: r.deadline?.toISOString() ?? null,
  }));
  return { jobs, total };
}

export type JobListItem = Awaited<ReturnType<typeof getJobs>>["jobs"][number];

/**
 * Counts for each filter option. Each facet ignores its own selection, so the numbers
 * show what picking that option would give with the other filters kept.
 */
export async function getJobFacets(filters: Omit<JobFilters, "page">) {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  const whereNoPlace = jobWhere(filters, "where");
  const city = sql<string>`unnest(${job.cities})`;
  const [roles, levels, exps, cities, [place]] = await Promise.all([
    db
      .select({ key: job.role, n: count() })
      .from(job)
      .where(jobWhere(filters, "role"))
      .groupBy(job.role),
    db
      .select({ key: job.level, n: count() })
      .from(job)
      .where(jobWhere(filters, "level"))
      .groupBy(job.level),
    db
      .select({ key: expBucket, n: count() })
      .from(job)
      .where(jobWhere(filters, "exp"))
      .groupBy(expBucket),
    db
      .select({ key: city, n: count() })
      .from(job)
      .where(whereNoPlace)
      .groupBy(city),
    db
      .select({
        all: count(),
        remote: sql<number>`count(*) filter (where ${job.remote})::int`,
      })
      .from(job)
      .where(whereNoPlace),
  ]);
  const toMap = (rows: { key: string; n: number }[]) =>
    Object.fromEntries(rows.map((r) => [r.key, Number(r.n)]));
  return {
    role: toMap(roles) as Record<string, number>,
    level: toMap(levels) as Record<string, number>,
    exp: toMap(exps.filter((r): r is { key: string; n: number } => r.key !== null)) as Record<string, number>,
    /** Jobs matching the other filters, whatever experience they ask for (or none stated). */
    anyExp: exps.reduce((n, r) => n + Number(r.n), 0),
    where: { ...toMap(cities), remote: Number(place.remote) } as Record<
      string,
      number
    >,
    anywhere: Number(place.all),
  };
}

/** Headline numbers for the jobs page. */
export async function getJobStats() {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  const [row] = await db
    .select({
      open: count(),
      companies: sql<number>`count(distinct ${job.company})::int`,
      /** Posted in the last 3 days: the same window as the "New" label on rows. */
      recent: sql<number>`count(*) filter (where ${job.postedAt} >= now() - interval '3 days')::int`,
    })
    .from(job)
    .where(and(eq(job.status, "open"), fresh));
  return row;
}

/**
 * Real numbers about one slice of the board (a landing page or a company), for its FAQ: how many,
 * how fresh, who's hiring, where, and at what level.
 */
export async function getSliceSummary(filters: Omit<JobFilters, "page">) {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  const where = jobWhere(filters);
  const city = sql<string>`unnest(${job.cities})`;
  const top = <T,>(rows: T[], n = 5) => rows.slice(0, n);
  const [[totals], companies, cities, roles, levels] = await Promise.all([
    db
      .select({
        total: count(),
        week: sql<number>`count(*) filter (where ${job.postedAt} >= now() - interval '7 days')::int`,
        remote: sql<number>`count(*) filter (where ${job.remote})::int`,
      })
      .from(job)
      .where(where),
    db
      .select({ name: sql<string>`min(${job.company})`, n: count() })
      .from(job)
      .where(where)
      .groupBy(sql`lower(${job.company})`)
      .orderBy(desc(count()), sql`min(${job.company})`)
      .limit(5),
    db.select({ key: city, n: count() }).from(job).where(where).groupBy(city).orderBy(desc(count())),
    db.select({ key: job.role, n: count() }).from(job).where(where).groupBy(job.role).orderBy(desc(count())),
    db.select({ key: job.level, n: count() }).from(job).where(where).groupBy(job.level),
  ]);
  const num = <T extends { n: number }>(rows: T[]) => rows.map((r) => ({ ...r, n: Number(r.n) }));
  return {
    total: Number(totals.total),
    week: Number(totals.week),
    remote: Number(totals.remote),
    companies: num(companies),
    // "india" is a marker on every Indian job, not a city.
    cities: top(num(cities).filter((c) => c.key !== "india")),
    roles: top(num(roles)),
    levels: Object.fromEntries(num(levels).map((l) => [l.key, l.n])) as Partial<Record<JobLevel, number>>,
  };
}

export type SliceSummary = Awaited<ReturnType<typeof getSliceSummary>>;

/** One job for its page, open or closed. Null when it was deleted (or never existed). */
export async function getJob(id: string) {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  const [row] = await db
    .select({
      ...listFields,
      sourceId: job.sourceId,
      externalId: job.externalId,
      cities: job.cities,
      description: job.description,
      status: job.status,
      lastSeenAt: job.lastSeenAt,
      updatedAt: job.updatedAt,
      // Closed, or past the listing window: the page says it's no longer open.
      listed: sql<boolean>`(${job.status} = 'open' and ${fresh})`,
    })
    .from(job)
    .where(eq(job.id, id))
    .limit(1);
  return row ?? null;
}

export type JobDetail = NonNullable<Awaited<ReturnType<typeof getJob>>>;

/** Companies with open jobs: name and count, biggest first. */
export async function getCompanies() {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  const rows = await db
    .select({ company: sql<string>`min(${job.company})`, n: count() })
    .from(job)
    .where(and(eq(job.status, "open"), fresh))
    .groupBy(sql`lower(${job.company})`)
    .orderBy(desc(count()));
  return rows.map((r) => ({ company: r.company, n: Number(r.n) }));
}

/**
 * Open jobs per place, by role and by level, for landing-page links and the sitemap. Places are
 * "india" (everything), "remote", and each city key: counts[place][role or level].
 */
export async function getLandingCounts() {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  const rows = await db
    .select({ remote: job.remote, cities: job.cities, role: job.role, level: job.level, n: count() })
    .from(job)
    .where(and(eq(job.status, "open"), fresh))
    .groupBy(job.remote, job.cities, job.role, job.level);
  const counts: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    const places = new Set(["india", ...(r.remote ? ["remote"] : []), ...r.cities]);
    for (const place of places) {
      const c = (counts[place] ??= {});
      c[r.role] = (c[r.role] ?? 0) + Number(r.n);
      c[r.level] = (c[r.level] ?? 0) + Number(r.n);
      c.all = (c.all ?? 0) + Number(r.n);
    }
  }
  return counts;
}

/** Open jobs with a description (the ones search engines can use), for the sitemap. */
export async function getSitemapJobs() {
  "use cache";
  cacheTag(jobsTags.feed);
  cacheLife("hours");

  return db
    .select({ id: job.id, title: job.title, company: job.company, updatedAt: job.updatedAt })
    .from(job)
    .where(and(eq(job.status, "open"), fresh, isNotNull(job.description)))
    .orderBy(desc(job.postedAt))
    .limit(40_000);
}

// ---- Studio (admin only; callers must check requireAdmin first). Uncached. ----

export async function listSources() {
  return db.select().from(jobSource).orderBy(jobSource.company);
}

export async function listManualJobs() {
  return db
    .select({
      id: job.id,
      title: job.title,
      company: job.company,
      status: job.status,
      featured: job.featured,
      deadline: job.deadline,
      updatedAt: job.updatedAt,
    })
    .from(job)
    .where(isNull(job.sourceId))
    .orderBy(desc(job.updatedAt));
}

export async function getManualJobForEdit(id: string) {
  const [row] = await db
    .select()
    .from(job)
    .where(and(eq(job.id, id), isNull(job.sourceId)))
    .limit(1);
  return row ?? null;
}
