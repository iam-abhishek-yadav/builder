"use server";

import { cookies } from "next/headers";
import { isStage, STAGE_COOKIE } from "@/lib/stage";

/** Remembers the reader's stage for a year; any other value clears it. Setting a cookie re-renders the page. */
export async function setStage(formData: FormData) {
  const stage = formData.get("stage");
  const jar = await cookies();
  if (isStage(stage)) {
    jar.set(STAGE_COOKIE, stage, {
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  } else {
    jar.delete(STAGE_COOKIE);
  }
}
