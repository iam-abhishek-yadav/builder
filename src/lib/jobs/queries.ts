import "server-only";
import {
  and,
  arrayContains,
  count,
  desc,
  eq,
  ilike,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { job, jobSource, type JobLevel, type JobRole } from "@/db/schema";
import { jobsTags } from "./tags";

export const JOBS_PAGE_SIZE = 30;
/** Top picks shows at most this many roles per company in each round. */
const PICKS_PER_COMPANY = 3;

export type JobFilters = {
  role?: JobRole;
  level?: JobLevel;
  /** A city key from jobCities, or "remote". */
  where?: string;
  q?: string;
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
};

type FacetKey = "role" | "level" | "where";

/** WHERE clause for open jobs matching the filters, optionally ignoring one facet (for its counts). */
/** Jobs stay listed for 40 days after posting (or until a later application deadline). */
export const JOB_MAX_AGE_DAYS = 40;
const fresh = sql`(${job.postedAt} >= now() - make_interval(days => ${JOB_MAX_AGE_DAYS}) or ${job.deadline} >= now())`;

function jobWhere(filters: Omit<JobFilters, "page">, omit?: FacetKey) {
  const conditions: SQL[] = [eq(job.status, "open"), fresh];
  if (filters.role && omit !== "role")
    conditions.push(eq(job.role, filters.role));
  if (filters.level && omit !== "level")
    conditions.push(eq(job.level, filters.level));
  if (omit !== "where") {
    if (filters.where === "remote") conditions.push(eq(job.remote, true));
    else if (filters.where)
      conditions.push(arrayContains(job.cities, [filters.where]));
  }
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
  const [roles, levels, cities, [place]] = await Promise.all([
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
    })
    .from(job)
    .where(and(eq(job.status, "open"), fresh));
  return row;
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
