import "server-only";

import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";

const COOKIE = "feedback_vid";
const YEAR = 60 * 60 * 24 * 365;

/**
 * `uuid.signature`. The signature is an HMAC of the id, keyed with CLERK_SECRET_KEY
 * (domain-separated, so the cookie is not a Clerk token). A bare UUID from before
 * signing, or any client-minted value, is ignored. Rotating the Clerk secret
 * starts visitors over; their old votes stay stored under the previous id.
 */
function cookieSecret() {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("CLERK_SECRET_KEY is not set");
  return secret;
}

async function signVisitorId(id: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`feedback-visitor:v1:${cookieSecret()}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(id));
  return Buffer.from(sig).toString("base64url");
}

function signaturesMatch(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** The browser's feedback id, or null when the cookie is missing or not signed by us. */
export async function getVisitorId(): Promise<string | null> {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (!value) return null;
  const dot = value.indexOf(".");
  if (dot <= 0) return null;
  const id = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  if (!z.uuid().safeParse(id).success || !sig) return null;
  const expected = await signVisitorId(id);
  return signaturesMatch(sig, expected) ? id : null;
}

/** Reuse the signed visitor cookie, or set a new one. Call only from the vote action and /api/track. */
export async function getOrCreateVisitorId(): Promise<string> {
  const existing = await getVisitorId();
  if (existing) return existing;
  const id = crypto.randomUUID();
  const jar = await cookies();
  jar.set(COOKIE, `${id}.${await signVisitorId(id)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: YEAR,
  });
  return id;
}
