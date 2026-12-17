import "server-only";
import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  ossIssue,
  ossRepo,
  type OssRepo,
  type OssRepoStatus,
} from "@/db/schema";
import { fetchRepos, GitHubRateLimited } from "./github";
import { languageSlug } from "./labels";

/** A repo with no human merge or commit for this long is treated as abandoned. */
export const ACTIVE_WITHIN_DAYS = 90;
/** Repos per GitHub query. Smaller queries cost less of GitHub's per-minute budget. */
const BATCH = 20;
/**
 * Batches run one at a time: GitHub's secondary rate limit trips on concurrent heavy queries, and its
 * docs ask for serial requests. A short pause between batches keeps the rate even.
 */
const CONCURRENCY = 1;
const PAUSE_MS = 1_000;
/** Stop starting batches after this long; the rest go first next run (oldest sync first). */
const TIME_BUDGET_MS = 240_000;

export type ContributeSyncResult = {
  repos: number;
  active: number;
  issues: number;
  failed: number;
  /** Left for the next run: the time budget ran out, or GitHub rate-limited us. */
  skipped: number;
  /** Set when GitHub rate-limited the run and it stopped early. */
  rateLimited?: string;
};

const day = 86_400_000;
const fmt = (d: Date) =>
  d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function judge(
  archived: boolean,
  lastHuman: Date | null,
): { status: OssRepoStatus; reason: string | null } {
  if (archived) return { status: "archived", reason: "Archived by its owner" };
  if (!lastHuman)
    return {
      status: "inactive",
      reason: "No recent merged PR or commit by a person",
    };
  if (Date.now() - lastHuman.getTime() > ACTIVE_WITHIN_DAYS * day)
    return {
      status: "inactive",
      reason: `No merged PR or commit by a person since ${fmt(lastHuman)}`,
    };
  return { status: "active", reason: null };
}

/**
 * Syncs one batch: one GitHub round trip, then a few bulk writes. A failed fetch only records the
 * error. A rate limit records nothing, so the repos keep their place at the front of the queue.
 */
async function syncBatch(repos: OssRepo[], runStart: Date) {
  const refs = repos.map((r) => ({ owner: r.owner, name: r.name }));
  let fetched;
  try {
    fetched = await fetchRepos(
      refs,
      (m) => judge(m.archived, m.lastHumanActivityAt).status === "active",
    );
  } catch (e) {
    if (e instanceof GitHubRateLimited)
      return { active: 0, issues: 0, failed: 0, rateLimited: e.message };
    const error = (e instanceof Error ? e.message : "Fetch failed").slice(
      0,
      300,
    );
    await db
      .update(ossRepo)
      .set({ lastError: error, lastSyncedAt: runStart })
      .where(
        inArray(
          ossRepo.id,
          repos.map((r) => r.id),
        ),
      );
    return { active: 0, issues: 0, failed: repos.length };
  }

  let active = 0;
  const issueRows = [];
  for (const [i, repo] of repos.entries()) {
    const f = fetched.get(refs[i])!;
    if (!f.found) {
      await db
        .update(ossRepo)
        .set({
          status: "not_found",
          statusReason:
            "GitHub can't find this repo (renamed, private or deleted)",
          lastError: null,
          issueCount: 0,
          lastSyncedAt: runStart,
        })
        .where(eq(ossRepo.id, repo.id));
      continue;
    }
    const { status, reason } = judge(f.archived, f.lastHumanActivityAt);
    const keep = status === "active" ? f.issues : [];
    if (status === "active") active++;
    await db
      .update(ossRepo)
      .set({
        owner: f.owner,
        name: f.name,
        description: f.description,
        language: f.language,
        languageSlug: f.language ? languageSlug(f.language) : null,
        stars: f.stars,
        topics: f.topics,
        status,
        statusReason: reason,
        lastError: null,
        lastHumanActivityAt: f.lastHumanActivityAt,
        issueCount: keep.length,
        lastSyncedAt: runStart,
      })
      .where(eq(ossRepo.id, repo.id));
    for (const is of keep)
      issueRows.push({ repoId: repo.id, ...is, lastSeenAt: runStart });
  }

  const excluded = (col: string) => sql.raw(`excluded.${col}`);
  for (let i = 0; i < issueRows.length; i += 200) {
    await db
      .insert(ossIssue)
      .values(issueRows.slice(i, i + 200))
      .onConflictDoUpdate({
        target: [ossIssue.repoId, ossIssue.number],
        // firstSeenAt is left alone: it drives "new since your last visit".
        set: {
          title: excluded("title"),
          url: excluded("url"),
          labels: excluded("labels"),
          kind: excluded("kind"),
          comments: excluded("comments"),
          taken: excluded("taken"),
          openedAt: excluded("opened_at"),
          activityAt: excluded("activity_at"),
          lastSeenAt: excluded("last_seen_at"),
        },
      });
  }
  // Closed, relabeled or stale issues, and every issue of a repo that went inactive.
  await db.delete(ossIssue).where(
    and(
      inArray(
        ossIssue.repoId,
        repos.map((r) => r.id),
      ),
      lt(ossIssue.lastSeenAt, runStart),
    ),
  );
  return { active, issues: issueRows.length, failed: 0 };
}

/** Syncs the given repos (or every enabled one, least recently synced first) within the time budget. */
export async function syncRepos(
  only?: OssRepo[],
): Promise<ContributeSyncResult> {
  const started = Date.now();
  const runStart = new Date();
  const repos =
    only ??
    (await db
      .select()
      .from(ossRepo)
      // Abandoned repos are left to the weekly check; archived and missing ones are never synced again.
      .where(and(eq(ossRepo.enabled, true), notInArray(ossRepo.status, REGULAR_SKIPS)))
      .orderBy(
        sql`${ossRepo.lastSyncedAt} asc nulls first`,
        asc(ossRepo.fullName),
      ));

  const batches: OssRepo[][] = [];
  for (let i = 0; i < repos.length; i += BATCH)
    batches.push(repos.slice(i, i + BATCH));

  const totals: ContributeSyncResult = {
    repos: 0,
    active: 0,
    issues: 0,
    failed: 0,
    skipped: 0,
  };
  let next = 0;
  async function worker() {
    while (next < batches.length && !totals.rateLimited) {
      if (Date.now() - started > TIME_BUDGET_MS) break;
      const batch = batches[next++];
      if (next > 1) await new Promise((r) => setTimeout(r, PAUSE_MS));
      const r = await syncBatch(batch, runStart);
      if (r.rateLimited) {
        // Stop here; this batch and the rest go first next run (they keep their old sync time).
        totals.rateLimited = r.rateLimited;
        break;
      }
      totals.repos += batch.length;
      totals.active += r.active;
      totals.issues += r.issues;
      totals.failed += r.failed;
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, batches.length) }, worker),
  );
  totals.skipped = repos.length - totals.repos;
  return totals;
}

/**
 * A repo the last full run missed has gone this long without a sync. The retry run comes 6 hours
 * after the daily full run, so repos that run reached were synced about 6 hours ago, and missed ones 24+.
 */
const MISSED_AFTER_HOURS = 9;

/**
 * The retry run between full runs: only repos the last full run didn't reach (GitHub rate limit or
 * the time budget) and repos whose last sync failed. Oldest first, like the full run.
 */
export async function syncMissedRepos(): Promise<ContributeSyncResult> {
  const missed = await db
    .select()
    .from(ossRepo)
    .where(
      and(
        eq(ossRepo.enabled, true),
        notInArray(ossRepo.status, REGULAR_SKIPS),
        or(
          isNull(ossRepo.lastSyncedAt),
          lt(
            ossRepo.lastSyncedAt,
            new Date(Date.now() - MISSED_AFTER_HOURS * 3_600_000),
          ),
          isNotNull(ossRepo.lastError),
        ),
      ),
    )
    .orderBy(
      sql`${ossRepo.lastSyncedAt} asc nulls first`,
      asc(ossRepo.fullName),
    );
  return missed.length
    ? syncRepos(missed)
    : { repos: 0, active: 0, issues: 0, failed: 0, skipped: 0 };
}

/**
 * The weekly check of abandoned repos (Sundays). A repo where a person merged a PR or committed in
 * the last ACTIVE_WITHIN_DAYS turns active again and rejoins the regular runs; the rest stay put.
 */
export async function syncAbandonedRepos(): Promise<ContributeSyncResult & { revived: number }> {
  const abandoned = await db
    .select()
    .from(ossRepo)
    .where(and(eq(ossRepo.enabled, true), eq(ossRepo.status, "inactive")))
    .orderBy(sql`${ossRepo.lastSyncedAt} asc nulls first`, asc(ossRepo.fullName));
  if (!abandoned.length) return { repos: 0, active: 0, issues: 0, failed: 0, skipped: 0, revived: 0 };
  const result = await syncRepos(abandoned);
  // Every repo here started abandoned, so any active one came back to life.
  return { ...result, revived: result.active };
}

/**
 * Never synced again by any run: archived and missing repos are final, and abandoned ones are only
 * rechecked on Sundays (syncAbandonedRepos). A repo's own Sync button in Studio still works.
 */
export const FINAL_STATUSES: OssRepoStatus[] = ["archived", "not_found"];
const REGULAR_SKIPS: OssRepoStatus[] = ["inactive", ...FINAL_STATUSES];

/** Disabled repos drop their issues right away. */
export async function clearRepoIssues(repoId: string) {
  await db.delete(ossIssue).where(eq(ossIssue.repoId, repoId));
  await db.update(ossRepo).set({ issueCount: 0 }).where(eq(ossRepo.id, repoId));
}
