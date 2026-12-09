import "server-only";
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { bookmark, comment, project, user, vote } from "@/db/schema";
import { profileTags } from "@/lib/profiles/tags";
import { tags } from "./tags";
import { currentWeek, isoDate, weekFromKey } from "./weeks";

// Correlated subqueries are written with explicit qualifiers: Drizzle omits table
// names in single-table selects, which would make `"id"` resolve to the inner table.
const voteCount = sql<number>`(select count(*) from "vote" v where v."project_id" = "project"."id")`.mapWith(Number);
const commentCount = sql<number>`(select count(*) from "comment" c where c."project_id" = "project"."id")`.mapWith(Number);

const projectSummaryFields = {
  id: project.id,
  slug: project.slug,
  name: project.name,
  tagline: project.tagline,
  techStack: project.techStack,
  launchedAt: project.launchedAt,
  voteCount,
  commentCount,
};

export type ProjectSummary = Awaited<ReturnType<typeof getLeaderboard>>["days"][number]["projects"][number];

/**
 * One Sunday–Saturday week, grouped by UTC launch day and ranked by votes.
 * Omit `weekKey` for the current week. A future or invalid key falls back to the current week.
 * "Today" and the current-week flag are read here, inside the cache, so they can lag by the
 * cache lifetime around UTC midnight.
 */
export async function getLeaderboard(weekKey?: string) {
  "use cache";
  cacheTag(tags.projects);
  cacheLife("minutes");

  const now = new Date();
  const current = currentWeek(now);
  const requested = weekKey ? weekFromKey(weekKey) : null;
  const week =
    requested && requested.key === weekKey && requested.start.getTime() <= current.start.getTime()
      ? requested
      : current;

  const rows = await db
    .select(projectSummaryFields)
    .from(project)
    .where(and(gte(project.launchedAt, week.start), lt(project.launchedAt, week.end)))
    .orderBy(desc(voteCount), desc(project.launchedAt))
    .limit(300);

  const days = new Map<string, typeof rows>();
  for (const row of rows) {
    const day = row.launchedAt.toISOString().slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), row]);
  }
  // Labels are computed here, inside the cache scope: reading the current time
  // during render is not allowed with Cache Components. They may lag by up to the
  // cache lifetime (minutes) around UTC midnight.
  return {
    weekKey: week.key,
    currentKey: current.key,
    todayKey: isoDate(now),
    days: [...days.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([day, projects]) => ({ day, label: dayLabel(day), projects })),
  };
}

const RECENT_PAST_LIMIT = 6;

/** Newest launches from before the current week, so an empty week can still point at them. */
export async function getRecentPastLaunches() {
  "use cache";
  cacheTag(tags.projects);
  cacheLife("minutes");

  const start = currentWeek(new Date()).start;
  return db
    .select(projectSummaryFields)
    .from(project)
    .where(lt(project.launchedAt, start))
    .orderBy(desc(project.launchedAt))
    .limit(RECENT_PAST_LIMIT);
}

/** Sunday of the earliest launch, or null when nothing has ever shipped. */
export async function getEarliestWeekKey() {
  "use cache";
  cacheTag(tags.projects);
  cacheLife("minutes");

  const [row] = await db
    .select({ launchedAt: project.launchedAt })
    .from(project)
    .orderBy(asc(project.launchedAt))
    .limit(1);
  return row ? currentWeek(row.launchedAt).key : null;
}

function dayLabel(day: string) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export async function getProjectBySlug(slug: string) {
  "use cache";
  cacheTag(tags.projects, tags.project(slug), profileTags.profiles);
  cacheLife("minutes");

  const [row] = await db
    .select({
      ...projectSummaryFields,
      description: project.description,
      websiteUrl: project.websiteUrl,
      repoUrl: project.repoUrl,
      maker: { id: user.id, name: user.name, image: user.image, handle: user.handle, publicId: user.publicId },
    })
    .from(project)
    .innerJoin(user, eq(user.id, project.makerId))
    .where(eq(project.slug, slug))
    .limit(1);
  return row ?? null;
}

export async function getComments(projectId: string) {
  "use cache";
  cacheTag(tags.comments(projectId), profileTags.profiles);
  cacheLife("minutes");

  return db
    .select({
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt,
      author: { id: user.id, name: user.name, image: user.image, handle: user.handle, publicId: user.publicId },
    })
    .from(comment)
    .innerJoin(user, eq(user.id, comment.userId))
    .where(eq(comment.projectId, projectId))
    .orderBy(comment.createdAt);
}

/** Which of the given projects the viewer has upvoted / bookmarked. */
export async function getViewerState(userId: string, projectIds: string[]) {
  if (projectIds.length === 0) return { voted: [] as string[], bookmarked: [] as string[] };
  return getViewerStateCached(userId, [...projectIds].sort());
}

async function getViewerStateCached(userId: string, projectIds: string[]) {
  "use cache";
  cacheTag(tags.viewer(userId));
  cacheLife("minutes");

  const [votes, bookmarks] = await Promise.all([
    db
      .select({ projectId: vote.projectId })
      .from(vote)
      .where(and(eq(vote.userId, userId), inArray(vote.projectId, projectIds))),
    db
      .select({ projectId: bookmark.projectId })
      .from(bookmark)
      .where(and(eq(bookmark.userId, userId), inArray(bookmark.projectId, projectIds))),
  ]);
  return {
    voted: votes.map((v) => v.projectId),
    bookmarked: bookmarks.map((b) => b.projectId),
  };
}

export async function getBookmarkedProjects(userId: string) {
  "use cache";
  cacheTag(tags.projects, tags.viewer(userId));
  cacheLife("minutes");

  return db
    .select(projectSummaryFields)
    .from(bookmark)
    .innerJoin(project, eq(project.id, bookmark.projectId))
    .where(eq(bookmark.userId, userId))
    .orderBy(desc(bookmark.createdAt));
}

/** Every project a builder launched, newest first (for their profile). */
export async function getProjectsByMaker(makerId: string) {
  "use cache";
  cacheTag(tags.projects);
  cacheLife("minutes");

  return db
    .select(projectSummaryFields)
    .from(project)
    .where(eq(project.makerId, makerId))
    .orderBy(desc(project.launchedAt))
    .limit(100);
}
