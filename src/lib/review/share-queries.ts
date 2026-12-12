import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { readinessShare, user } from "@/db/schema";
import { profileTags } from "@/lib/profiles/tags";
import { readinessTags } from "@/lib/questions/tags";
import { getTrack } from "./tracks";

/** Share ids are 8 lowercase base36 characters (randomPublicId). */
export const isShareId = (id: string) => /^[a-z0-9]{8}$/.test(id);

/** A shared readiness card with its builder's display fields, or null once deleted. */
export async function getReadinessShare(id: string) {
  "use cache";
  cacheTag(readinessTags.share(id));
  cacheLife("days");

  if (!isShareId(id)) return null;
  const [row] = await db
    .select({
      id: readinessShare.id,
      userId: readinessShare.userId,
      track: readinessShare.track,
      percent: readinessShare.percent,
      practised: readinessShare.practised,
      skills: readinessShare.skills,
      topSkills: readinessShare.topSkills,
      createdAt: readinessShare.createdAt,
      name: user.name,
      image: user.image,
      handle: user.handle,
      publicId: user.publicId,
    })
    .from(readinessShare)
    .innerJoin(user, eq(user.id, readinessShare.userId))
    .where(eq(readinessShare.id, id))
    .limit(1);
  const track = row ? getTrack(row.track) : undefined;
  if (!row || !track) return null;
  // A renamed builder shows their new name.
  cacheTag(profileTags.profile(row.userId));
  return { ...row, trackName: track.name, goal: track.goal };
}

export type SharedReadiness = NonNullable<Awaited<ReturnType<typeof getReadinessShare>>>;
