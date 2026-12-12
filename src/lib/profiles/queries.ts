import "server-only";
import { eq, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getProjectsByMaker } from "@/lib/launchpad/queries";
import { profileTags } from "./tags";

const publicProfileFields = {
  id: user.id,
  name: user.name,
  image: user.image,
  handle: user.handle,
  publicId: user.publicId,
  headline: user.headline,
  bio: user.bio,
  links: user.links,
  openToWork: user.openToWork,
  workTypes: user.workTypes,
  workRoles: user.workRoles,
  workLocations: user.workLocations,
  workCity: user.workCity,
  showPracticeProgress: user.showPracticeProgress,
  showMastery: user.showMastery,
  leetcodeUsername: user.leetcodeUsername,
  createdAt: user.createdAt,
};

export type PublicProfile = NonNullable<Awaited<ReturnType<typeof getProfileByKey>>>;

/** Looks a profile up by handle or by permanent public id (both lowercase). */
export async function getProfileByKey(key: string) {
  "use cache";
  cacheTag(profileTags.profiles);
  cacheLife("hours");

  const k = key.toLowerCase();
  const [row] = await db
    .select(publicProfileFields)
    .from(user)
    .where(or(eq(user.handle, k), eq(user.publicId, k)))
    // A handle match wins over an id match (handles can't equal an existing id, but be safe).
    .orderBy(sql`case when ${user.handle} = ${k} then 0 else 1 end`)
    .limit(1);
  if (!row) return null;
  cacheTag(profileTags.profile(row.id));
  return row;
}

/** Launches plus skills derived from their tech stacks. */
export async function getProfileWork(userId: string) {
  const launches = await getProjectsByMaker(userId);
  const counts = new Map<string, number>();
  for (const p of launches) for (const t of p.techStack) counts.set(t, (counts.get(t) ?? 0) + 1);
  const skills = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, projects]) => ({ name, projects }));
  const totalVotes = launches.reduce((n, p) => n + p.voteCount, 0);
  return { launches, skills, totalVotes };
}

/** The signed-in user's editable profile (settings page). Uncached. */
export async function getEditableProfile(userId: string) {
  const [row] = await db.select(publicProfileFields).from(user).where(eq(user.id, userId)).limit(1);
  return row ?? null;
}
