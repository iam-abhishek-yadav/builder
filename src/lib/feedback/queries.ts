import "server-only";

import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { pageFeedback } from "@/db/schema";

export async function getMyFeedback(path: string, visitorId: string | null) {
  if (!visitorId) return null;
  const [row] = await db
    .select({ helpful: pageFeedback.helpful, note: pageFeedback.note })
    .from(pageFeedback)
    .where(and(eq(pageFeedback.path, path), eq(pageFeedback.visitorId, visitorId)))
    .limit(1);
  return row ?? null;
}

export type FeedbackPageSummary = {
  path: string;
  kind: "article" | "roadmap" | "sheet" | "dsa" | "internals";
  yes: number;
  no: number;
};

/** One row per page, No votes first, then the lowest share of Yes votes. */
export async function listFeedbackPages(): Promise<FeedbackPageSummary[]> {
  const rows = await db
    .select({
      path: pageFeedback.path,
      kind: pageFeedback.kind,
      yes: sql<number>`cast(count(*) filter (where ${pageFeedback.helpful}) as int)`,
      no: sql<number>`cast(count(*) filter (where not ${pageFeedback.helpful}) as int)`,
    })
    .from(pageFeedback)
    .groupBy(pageFeedback.path, pageFeedback.kind);

  return rows
    .map((row) => ({ ...row, yes: Number(row.yes), no: Number(row.no) }))
    .sort((a, b) => b.no - a.no || a.yes / (a.yes + a.no) - b.yes / (b.yes + b.no));
}

export type FeedbackNote = {
  id: string;
  path: string;
  note: string;
  updatedAt: Date;
  signedIn: boolean;
};

/** Latest No votes that included a note. */
export async function listRecentNotes(limit = 50): Promise<FeedbackNote[]> {
  const rows = await db
    .select({
      id: pageFeedback.id,
      path: pageFeedback.path,
      note: pageFeedback.note,
      updatedAt: pageFeedback.updatedAt,
      signedIn: sql<boolean>`${pageFeedback.userId} is not null`,
    })
    .from(pageFeedback)
    .where(and(eq(pageFeedback.helpful, false), isNotNull(pageFeedback.note)))
    .orderBy(desc(pageFeedback.updatedAt))
    .limit(limit);

  return rows.flatMap((row) =>
    row.note ? [{ id: row.id, path: row.path, note: row.note, updatedAt: row.updatedAt, signedIn: Boolean(row.signedIn) }] : [],
  );
}
