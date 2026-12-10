import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { isStudioUnlocked } from "@/lib/studio/session";

/**
 * Admins have `publicMetadata.role === "admin"` in Clerk (set via the Dashboard or
 * Backend API). Calls Clerk's API, so use it only on admin pages and actions.
 */
export async function isAdmin() {
  const user = await currentUser();
  return user?.publicMetadata?.role === "admin";
}

/** Clerk admin check only, without the Studio password. For the unlock page itself. */
export async function requireClerkAdmin() {
  const user = await currentUser();
  if (user?.publicMetadata?.role !== "admin") notFound();
  return user;
}

/**
 * For admin-only pages and actions: non-admins get a 404 rather than a hint that it
 * exists; an admin who hasn't entered the Studio password is sent to /studio/unlock.
 */
export async function requireAdmin() {
  const user = await requireClerkAdmin();
  if (!(await isStudioUnlocked(user.id))) redirect("/studio/unlock");
  return user;
}
