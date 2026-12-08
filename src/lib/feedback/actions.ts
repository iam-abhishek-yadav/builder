"use server";

import { z } from "zod";
import { db } from "@/db";
import { pageFeedback } from "@/db/schema";
import { clientIp, consumeRate, FEEDBACK_NOTES_PER_HOUR, FEEDBACK_VOTES_PER_HOUR } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";
import { feedbackKinds, isFeedbackTarget, type FeedbackKind } from "./paths";
import { getOrCreateVisitorId } from "./visitor";

const inputSchema = z.object({
  path: z.string().trim().min(1).max(200),
  kind: z.enum(feedbackKinds),
  helpful: z.boolean(),
  note: z.string().max(500).optional(),
});

export type FeedbackResult = { ok: true; helpful: boolean } | { ok: false; error: string };

/** Save or update this browser's vote for one learning page. */
export async function submitPageFeedback(input: {
  path: string;
  kind: FeedbackKind;
  helpful: boolean;
  note?: string;
}): Promise<FeedbackResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Couldn't save your vote. Try again." };

  const { path, kind, helpful } = parsed.data;
  if (!(await isFeedbackTarget(path, kind))) return { ok: false, error: "That page can't take feedback." };

  const note = helpful ? null : parsed.data.note?.trim() || null;
  const ip = await clientIp();
  // Notes are the part that fills Studio, so they have a tighter cap than a Yes/No click.
  // Checked before the cookie is issued, so a rejected request does not mint a new visitor.
  if (note && !(await consumeRate(`feedback-note:${ip}`, FEEDBACK_NOTES_PER_HOUR))) {
    return { ok: false, error: "Too many notes from this network. Try again in a little while." };
  }
  if (!(await consumeRate(`feedback:${ip}`, FEEDBACK_VOTES_PER_HOUR))) {
    return { ok: false, error: "Too many votes from this network. Try again in a little while." };
  }

  const [user, visitorId] = await Promise.all([getCurrentUser(), getOrCreateVisitorId()]);

  await db
    .insert(pageFeedback)
    .values({ path, kind, helpful, note, userId: user?.id ?? null, visitorId })
    .onConflictDoUpdate({
      target: [pageFeedback.path, pageFeedback.visitorId],
      set: { kind, helpful, note, userId: user?.id ?? null, updatedAt: new Date() },
    });

  return { ok: true, helpful };
}
