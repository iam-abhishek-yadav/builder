import "server-only";
import { and, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { job, jobSource, type JobSource } from "@/db/schema";
import { classifyLevel, classifyLocation, classifyRole } from "./classify";
import { experienceYears } from "./description";
import { providers, type RawJob } from "./providers";
import { JOB_MAX_AGE_DAYS } from "./queries";

export type SyncResult = { company: string; ok: boolean; kept: number; fetched: number; error?: string };

/** Days a closed imported job is kept before it is deleted. */
const KEEP_CLOSED_DAYS = 30;
const CONCURRENCY = 4;

/**
 * Imports one company's board: keeps tech roles open to India (on-site in India or
 * remote-eligible), upserts them, and closes ones that left the board. A failed fetch
 * changes no jobs, so a provider outage never empties the feed.
 */
export async function syncSource(source: JobSource): Promise<SyncResult> {
  const runStart = new Date();
  // Open jobs we already hold, so providers with per-job detail calls only fetch new postings.
  const held = await db
    .select({ externalId: job.externalId })
    .from(job)
    .where(and(eq(job.sourceId, source.id), eq(job.status, "open"), isNotNull(job.description)));
  const known = new Set(held.map((h) => h.externalId!));

  let fetched;
  try {
    fetched = await providers[source.kind].fetch(source.token, { known });
  } catch (e) {
    const error = e instanceof Error ? e.message : "Fetch failed";
    await db.update(jobSource).set({ lastSyncedAt: runStart, lastError: error.slice(0, 300) }).where(eq(jobSource.id, source.id));
    return { company: source.company, ok: false, kept: 0, fetched: 0, error };
  }

  const raw = fetched.filter((r): r is RawJob => !("known" in r));
  const stillListed = fetched.filter((r) => "known" in r && known.has(r.externalId)).map((r) => r.externalId);

  const seen = new Set<string>();
  const rows = [];
  const cutoff = Date.now() - JOB_MAX_AGE_DAYS * 86_400_000;
  for (const r of raw) {
    // Older postings are skipped, so they close here and drop off the feed.
    if (r.postedAt.getTime() < cutoff) continue;
    if (!r.externalId || !r.title || !/^https?:\/\//.test(r.applyUrl) || seen.has(r.externalId)) continue;
    const role = classifyRole(r.title);
    if (!role) continue;
    const where = classifyLocation({ text: r.location, remote: r.remote, countries: r.countries });
    if (!where.eligible) continue;
    seen.add(r.externalId);
    const years = experienceYears(r.description);
    rows.push({
      sourceId: source.id,
      externalId: r.externalId,
      title: r.title.slice(0, 200),
      company: source.company,
      location: r.location.slice(0, 300),
      cities: where.cities,
      remote: where.remote,
      role,
      level: classifyLevel(r.title, r.employmentType, years),
      salary: r.salary?.slice(0, 120) ?? null,
      description: r.description,
      experienceYears: years,
      applyUrl: r.applyUrl,
      postedAt: r.postedAt,
      status: "open" as const,
      lastSeenAt: runStart,
    });
  }

  const excluded = (col: string) => sql.raw(`excluded.${col}`);
  for (let i = 0; i < rows.length; i += 200) {
    await db
      .insert(job)
      .values(rows.slice(i, i + 200))
      .onConflictDoUpdate({
        target: [job.sourceId, job.externalId],
        // `featured` is left alone so admin picks survive syncs.
        set: {
          title: excluded("title"),
          company: excluded("company"),
          location: excluded("location"),
          cities: excluded("cities"),
          remote: excluded("remote"),
          role: excluded("role"),
          level: excluded("level"),
          salary: excluded("salary"),
          description: excluded("description"),
          experienceYears: excluded("experience_years"),
          applyUrl: excluded("apply_url"),
          postedAt: excluded("posted_at"),
          status: excluded("status"),
          lastSeenAt: excluded("last_seen_at"),
          updatedAt: sql`now()`,
        },
      });
  }

  // Known jobs still on the board: only mark them seen. Their stored details stay, and the age
  // cutoff still applies, so old ones close below.
  for (let i = 0; i < stillListed.length; i += 500) {
    await db
      .update(job)
      .set({ lastSeenAt: runStart })
      .where(
        and(
          eq(job.sourceId, source.id),
          inArray(job.externalId, stillListed.slice(i, i + 500)),
          gte(job.postedAt, new Date(cutoff)),
        ),
      );
  }

  // Anything this run didn't see is gone from the board (or no longer qualifies).
  await db
    .update(job)
    .set({ status: "closed" })
    .where(and(eq(job.sourceId, source.id), eq(job.status, "open"), or(isNull(job.lastSeenAt), lt(job.lastSeenAt, runStart))));
  await db
    .update(jobSource)
    .set({ lastSyncedAt: runStart, lastError: null, openCount: rows.length + stillListed.length })
    .where(eq(jobSource.id, source.id));

  return { company: source.company, ok: true, kept: rows.length + stillListed.length, fetched: fetched.length };
}

/**
 * A source the last full run missed has gone this long without a sync. The retry run comes 6 hours
 * after the daily full run, so sources that run reached were synced about 6 hours ago, and missed ones 24+.
 */
const MISSED_AFTER_HOURS = 9;

/** Syncs every enabled source, then closes expired hand-picked jobs and prunes old closed imports. */
export async function syncAllSources() {
  const sources = await db.select().from(jobSource).where(eq(jobSource.enabled, true));
  const results = await syncSources(sources);

  const now = new Date();
  await db.update(job).set({ status: "closed" }).where(and(eq(job.status, "open"), isNotNull(job.deadline), lt(job.deadline, now)));
  await db
    .delete(job)
    .where(
      and(
        isNotNull(job.sourceId),
        eq(job.status, "closed"),
        lt(job.lastSeenAt, new Date(now.getTime() - KEEP_CLOSED_DAYS * 86_400_000)),
      ),
    );

  return summarize(results);
}

/**
 * The retry run after the daily full run: only sources whose last sync failed or that the full run
 * didn't reach. No pruning; the next full run does that.
 */
export async function syncFailedSources() {
  const sources = await db
    .select()
    .from(jobSource)
    .where(
      and(
        eq(jobSource.enabled, true),
        or(
          isNotNull(jobSource.lastError),
          isNull(jobSource.lastSyncedAt),
          lt(jobSource.lastSyncedAt, new Date(Date.now() - MISSED_AFTER_HOURS * 3_600_000)),
        ),
      ),
    );
  return summarize(await syncSources(sources));
}

async function syncSources(sources: JobSource[]) {
  const results: SyncResult[] = [];
  let next = 0;
  async function worker() {
    while (next < sources.length) {
      const source = sources[next++];
      results.push(await syncSource(source));
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, sources.length) }, worker));
  return results;
}

function summarize(results: SyncResult[]) {
  return {
    sources: results.length,
    failed: results.filter((r) => !r.ok).length,
    open: results.reduce((n, r) => n + r.kept, 0),
    results,
  };
}
