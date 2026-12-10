"use server";

import { redirect } from "next/navigation";
import { requireClerkAdmin } from "@/lib/admin";
import { clientIp, consumeRate } from "@/lib/rate-limit";
import { verifyPassword } from "./password-hash";
import { clearStudioUnlock, setStudioUnlocked, studioPasswordHash } from "./session";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ATTEMPTS_PER_WINDOW = 5;

export type UnlockState = { error?: string };

export async function unlockStudio(_prev: UnlockState, formData: FormData): Promise<UnlockState> {
  const user = await requireClerkAdmin();
  const hash = studioPasswordHash();
  if (!hash) return { error: "STUDIO_PASSWORD_HASH is not set on this deployment." };

  const ip = await clientIp();
  const [userOk, ipOk] = await Promise.all([
    consumeRate(`studio-unlock:user:${user.id}`, ATTEMPTS_PER_WINDOW, FIFTEEN_MINUTES),
    consumeRate(`studio-unlock:ip:${ip}`, ATTEMPTS_PER_WINDOW, FIFTEEN_MINUTES),
  ]);
  if (!userOk || !ipOk) return { error: "Too many attempts. Try again in 15 minutes." };

  const password = formData.get("password");
  if (typeof password !== "string" || !password || password.length > 256 || !(await verifyPassword(password, hash))) {
    return { error: "Wrong password." };
  }
  await setStudioUnlocked(user.id, hash);
  redirect("/studio");
}

export async function lockStudio() {
  await clearStudioUnlock();
  redirect("/");
}
