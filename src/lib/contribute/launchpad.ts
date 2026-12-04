import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ossRepo, type OssRepo } from "@/db/schema";
import { parseRepoRef } from "./labels";

/** { owner, name } when the URL is a GitHub repo, else null. */
export function githubRepoOf(repoUrl: string | null) {
  if (!repoUrl || !/^https?:\/\/(www\.)?github\.com\//i.test(repoUrl)) return null;
  return parseRepoRef(repoUrl);
}

/**
 * Lists a Launchpad project's repo on /contribute. A repo already listed from another source
 * just gets linked to the project. Returns the repo row (sync it to fill in issues).
 */
export async function listProjectRepo(projectId: string, repoUrl: string | null): Promise<OssRepo | null> {
  const ref = githubRepoOf(repoUrl);
  if (!ref) return null;
  const fullName = `${ref.owner}/${ref.name}`.toLowerCase();
  const [existing] = await db.select().from(ossRepo).where(eq(ossRepo.fullName, fullName)).limit(1);
  if (existing) {
    if (existing.projectId) return existing;
    const [linked] = await db.update(ossRepo).set({ projectId }).where(eq(ossRepo.id, existing.id)).returning();
    return linked;
  }
  const [created] = await db.insert(ossRepo).values({ fullName, ...ref, source: "launchpad", projectId }).onConflictDoNothing().returning();
  return created ?? null;
}

/** Stops listing. A repo that is also on our own list stays there, just unlinked from the project. */
export async function unlistProjectRepo(projectId: string) {
  const rows = await db.select().from(ossRepo).where(eq(ossRepo.projectId, projectId));
  for (const r of rows) {
    if (r.source === "launchpad") await db.delete(ossRepo).where(eq(ossRepo.id, r.id));
    else await db.update(ossRepo).set({ projectId: null }).where(eq(ossRepo.id, r.id));
  }
  return rows.some((r) => r.source !== "launchpad");
}

export async function getProjectListing(projectId: string) {
  const [row] = await db
    .select({ status: ossRepo.status, statusReason: ossRepo.statusReason, issueCount: ossRepo.issueCount, enabled: ossRepo.enabled })
    .from(ossRepo)
    .where(eq(ossRepo.projectId, projectId))
    .limit(1);
  return row ?? null;
}
