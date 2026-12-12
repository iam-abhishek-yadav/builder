"use server";

import { and, desc, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { readinessShare } from "@/db/schema";
import { profilePath, randomPublicId } from "@/lib/profiles/handle";
import { readinessTags } from "@/lib/questions/tags";
import { consumeRate } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";
import { getMastery } from "./queries";
import { getTrack } from "./tracks";

/** Share links one account can make in an hour. */
const SHARES_PER_HOUR = 20;

export type ShareResult = { ok: true; id: string } | { ok: false; error: string };

/**
 * Freezes the builder's current score on one track into a share link. Sharing the same score
 * again returns the existing link, so repeat clicks don't pile up copies.
 */
export async function shareReadiness(trackSlug: string): Promise<ShareResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Sign in to share your readiness." };
  if (typeof trackSlug !== "string" || !getTrack(trackSlug)) return { ok: false, error: "Bad request" };

  const mastery = await getMastery(me.id);
  const t = mastery.tracks.find((x) => x.slug === trackSlug);
  if (!t || t.practised === 0) return { ok: false, error: "Answer a few review questions on this track first." };

  const [latest] = await db
    .select({ id: readinessShare.id, percent: readinessShare.percent, practised: readinessShare.practised, skills: readinessShare.skills })
    .from(readinessShare)
    .where(and(eq(readinessShare.userId, me.id), eq(readinessShare.track, t.slug)))
    .orderBy(desc(readinessShare.createdAt))
    .limit(1);
  if (latest && latest.percent === t.percent && latest.practised === t.practised && latest.skills === t.skills) {
    return { ok: true, id: latest.id };
  }

  if (!(await consumeRate(`readiness-share:${me.id}`, SHARES_PER_HOUR))) {
    return { ok: false, error: "Too many share links this hour. Try again later." };
  }
  const id = randomPublicId();
  await db.insert(readinessShare).values({
    id,
    userId: me.id,
    track: t.slug,
    percent: t.percent,
    practised: t.practised,
    skills: t.skills,
    topSkills: t.topSkills,
  });
  return { ok: true, id };
}

/** Deletes a share link (owner only). The page then 404s; images already cached elsewhere stay. */
export async function deleteReadinessShare(id: string) {
  const me = await getCurrentUser();
  if (!me || typeof id !== "string") return;
  await db.delete(readinessShare).where(and(eq(readinessShare.id, id), eq(readinessShare.userId, me.id)));
  updateTag(readinessTags.share(id));
  redirect(`${profilePath(me)}#mastery`);
}
