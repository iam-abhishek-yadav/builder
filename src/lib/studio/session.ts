import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "studio_unlock";
const TTL_SECONDS = 12 * 60 * 60;

/** The scrypt hash of the Studio password, from STUDIO_PASSWORD_HASH (see `pnpm studio:hash`). */
export function studioPasswordHash(): string | null {
  return process.env.STUDIO_PASSWORD_HASH?.trim() || null;
}

/**
 * Keyed with the Clerk secret and the password hash, so changing the password
 * (or rotating the Clerk secret) ends every open Studio session.
 */
function sign(userId: string, expires: number, hash: string) {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("CLERK_SECRET_KEY is not set");
  return createHmac("sha256", `studio-unlock:v1:${secret}:${hash}`).update(`${userId}.${expires}`).digest("base64url");
}

/** True when this browser entered the Studio password as this Clerk user and it hasn't expired. */
export async function isStudioUnlocked(userId: string): Promise<boolean> {
  const hash = studioPasswordHash();
  if (!hash) return false;
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [expiresText, sig] = value.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < Date.now() || !sig) return false;
  const expected = Buffer.from(sign(userId, expires, hash));
  const actual = Buffer.from(sig);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Call only after the password was verified. */
export async function setStudioUnlocked(userId: string, hash: string) {
  const expires = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  (await cookies()).set(COOKIE, `${expires}.${sign(userId, expires, hash)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

export async function clearStudioUnlock() {
  (await cookies()).delete(COOKIE);
}
