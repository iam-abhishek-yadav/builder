"use server";

import { and, asc, eq, inArray, isNotNull, notInArray, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { ossRepo, ossRepoStatus, ossSavedRepo, project } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/session";
import { parseRepoRef } from "./labels";
import { getProjectListing, listProjectRepo, unlistProjectRepo } from "./launchpad";
import { clearRepoIssues, FINAL_STATUSES, syncRepos } from "./sync";
import { contributeTags } from "./tags";

export type ActionState = { ok?: boolean; message?: string; error?: string };

// ---- Viewer: saved repos ----

export async function toggleSavedRepo(repoId: string) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, error: "Sign in first" };
  if (!z.uuid().safeParse(repoId).success) return { ok: false as const, error: "Bad id" };
  const where = and(eq(ossSavedRepo.userId, user.id), eq(ossSavedRepo.repoId, repoId));
  const removed = await db.delete(ossSavedRepo).where(where).returning({ repoId: ossSavedRepo.repoId });
  if (removed.length === 0) await db.insert(ossSavedRepo).values({ userId: user.id, repoId }).onConflictDoNothing();
  refresh();
  return { ok: true as const, saved: removed.length === 0 };
}

/**
 * Marks the viewer's saved repos as seen, after the Saved tab has shown them. Doesn't
 * refresh: the "new" badges stay visible until the next visit.
 */
export async function markSavedSeen(repoIds: string[]) {
  const user = await getCurrentUser();
  if (!user) return;
  const ids = repoIds.filter((id) => z.uuid().safeParse(id).success).slice(0, 500);
  if (!ids.length) return;
  await db
    .update(ossSavedRepo)
    .set({ seenAt: new Date() })
    .where(and(eq(ossSavedRepo.userId, user.id), inArray(ossSavedRepo.repoId, ids)));
}

// ---- Studio ----

/** Adds a repo after checking GitHub has it, then syncs it right away. */
export async function addRepo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const ref = parseRepoRef(String(formData.get("repo") ?? ""));
  if (!ref) return { error: "Enter a GitHub repo as owner/name or its URL." };
  const fullName = `${ref.owner}/${ref.name}`.toLowerCase();
  const [existing] = await db.select({ id: ossRepo.id }).from(ossRepo).where(eq(ossRepo.fullName, fullName)).limit(1);
  if (existing) return { error: `${ref.owner}/${ref.name} is already listed.` };

  const [repo] = await db.insert(ossRepo).values({ fullName, ...ref, source: "curated" }).returning();
  const r = await syncRepos([repo]);
  const [after] = await db.select().from(ossRepo).where(eq(ossRepo.id, repo.id)).limit(1);
  updateTag(contributeTags.feed);
  if (r.rateLimited) return { ok: true, message: `Added ${ref.owner}/${ref.name}. ${r.rateLimited}; it syncs on the next scheduled run.` };
  if (r.failed) return { ok: true, message: `Added ${ref.owner}/${ref.name}, but the sync failed: ${after?.lastError ?? "unknown error"}` };
  if (after?.status === "not_found") {
    await db.delete(ossRepo).where(eq(ossRepo.id, repo.id));
    return { error: `GitHub can't find ${ref.owner}/${ref.name}.` };
  }
  return {
    ok: true,
    message:
      after?.status === "active"
        ? `Added ${after.owner}/${after.name}: ${after.issueCount} beginner issues.`
        : `Added ${ref.owner}/${ref.name}, but it's hidden for now: ${after?.statusReason ?? after?.status}.`,
  };
}

export async function toggleRepo(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const [repo] = await db.select().from(ossRepo).where(eq(ossRepo.id, id)).limit(1);
  if (!repo) return;
  await db.update(ossRepo).set({ enabled: !repo.enabled }).where(eq(ossRepo.id, id));
  if (repo.enabled) await clearRepoIssues(id);
  else await syncRepos([{ ...repo, enabled: true }]);
  updateTag(contributeTags.feed);
}

export async function deleteRepo(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  await db.delete(ossRepo).where(eq(ossRepo.id, id)); // issues and saves cascade
  updateTag(contributeTags.feed);
}

export async function syncRepoNow(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const [repo] = await db.select().from(ossRepo).where(eq(ossRepo.id, id)).limit(1);
  if (!repo) return;
  await syncRepos([repo]);
  updateTag(contributeTags.feed);
}

export async function syncAllReposNow(): Promise<ActionState> {
  await requireAdmin();
  const r = await syncRepos();
  updateTag(contributeTags.feed);
  return {
    ok: r.failed === 0,
    message: `Synced ${r.repos} repos: ${r.active} active, ${r.issues} issues.${r.failed ? ` ${r.failed} failed.` : ""}${
      r.skipped ? ` ${r.skipped} left for the next run (${r.rateLimited ?? "time limit"}).` : ""
    }`,
  };
}

/**
 * Syncs the repos in one Studio tab: "errors" retries every repo whose last sync failed, a status
 * tab re-syncs the repos in it. Least recently synced first; what the time limit leaves goes
 * first next run. Hidden repos are never synced.
 */
export async function syncReposInTab(tab: string): Promise<ActionState> {
  await requireAdmin();
  const status = ossRepoStatus.enumValues.find((s) => s === tab);
  if (tab !== "errors" && !status) return { error: "Nothing to sync in this tab." };
  // Archived and missing repos are final: no bulk re-sync (each row's own Sync button still works).
  if (status && FINAL_STATUSES.includes(status)) return { error: "Archived and missing repos aren't synced again." };
  const repos = await db
    .select()
    .from(ossRepo)
    .where(
      and(
        eq(ossRepo.enabled, true),
        status ? eq(ossRepo.status, status) : and(isNotNull(ossRepo.lastError), notInArray(ossRepo.status, FINAL_STATUSES)),
      ),
    )
    .orderBy(sql`${ossRepo.lastSyncedAt} asc nulls first`, asc(ossRepo.fullName));
  if (!repos.length) return { ok: true, message: "Nothing to sync here." };

  const r = await syncRepos(repos);
  updateTag(contributeTags.feed);
  refresh();
  const [{ stillFailing }] = await db
    .select({ stillFailing: sql<number>`count(*)::int` })
    .from(ossRepo)
    .where(and(inArray(ossRepo.id, repos.map((x) => x.id)), isNotNull(ossRepo.lastError)));
  return {
    ok: stillFailing === 0,
    message: `Synced ${r.repos} of ${repos.length} repos: ${r.active} active, ${r.issues} issues.${
      stillFailing ? ` ${stillFailing} still failing (see Sync errors).` : ""
    }${r.skipped ? ` ${r.skipped} left for later (${r.rateLimited ?? "time limit"}): run it again${r.rateLimited ? " after that" : ""}.` : ""}`,
  };
}

// ---- Launchpad makers ----

export type ListingState = { listed: boolean; message?: string; error?: string };

/** The maker turns listing of their project's GitHub issues on or off. Lists sync right away. */
export async function setProjectListing(projectId: string, listed: boolean): Promise<ListingState> {
  const me = await getCurrentUser();
  if (!me) return { listed: !listed, error: "Sign in first." };
  if (!z.uuid().safeParse(projectId).success) return { listed: !listed, error: "Project not found." };
  const [p] = await db.select({ makerId: project.makerId, repoUrl: project.repoUrl }).from(project).where(eq(project.id, projectId)).limit(1);
  if (!p || p.makerId !== me.id) return { listed: !listed, error: "Only the maker can change this." };

  if (!listed) {
    const stays = await unlistProjectRepo(projectId);
    updateTag(contributeTags.feed);
    return { listed: false, message: stays ? "Unlinked. This repo is also on our curated list, so its issues stay on Contribute." : "No longer listed." };
  }
  const repo = await listProjectRepo(projectId, p.repoUrl);
  if (!repo) return { listed: false, error: "Only public GitHub repos can be listed." };
  await syncRepos([repo]);
  updateTag(contributeTags.feed);
  const after = await getProjectListing(projectId);
  return { listed: true, message: listingMessage(after) };
}

function listingMessage(l: Awaited<ReturnType<typeof getProjectListing>>) {
  if (!l) return "Listed. Issues appear after the next sync.";
  if (!l.enabled) return "Listed, but hidden by a moderator.";
  if (l.status === "not_found") return "GitHub can't find this repo. Is it public?";
  if (l.status !== "active") return `Listed, but hidden for now: ${l.statusReason ?? "not active"}.`;
  if (!l.issueCount)
    return "Listed. No open issues with a beginner label yet: add “good first issue” or “help wanted” to some, and they'll show up after the daily sync.";
  return `Listed: ${l.issueCount} beginner ${l.issueCount === 1 ? "issue is" : "issues are"} on Contribute.`;
}
