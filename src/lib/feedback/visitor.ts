import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";

const COOKIE = "feedback_vid";
const YEAR = 60 * 60 * 24 * 365;

/** The browser's feedback id, or null when this visitor has never voted. */
export async function getVisitorId(): Promise<string | null> {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  return value && z.uuid().safeParse(value).success ? value : null;
}

/** Reuse the visitor cookie, or set a new one. Call only from the vote action. */
export async function getOrCreateVisitorId(): Promise<string> {
  const existing = await getVisitorId();
  if (existing) return existing;
  const id = crypto.randomUUID();
  const jar = await cookies();
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: YEAR,
  });
  return id;
}
