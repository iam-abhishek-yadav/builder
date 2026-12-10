import "server-only";
import { cookies } from "next/headers";
import type { JobLevel } from "@/db/schema";

/**
 * Where a reader is in their career. It reuses the job levels, so "Senior" means the same thing
 * on the homepage as on /jobs. It only reorders sections and picks previews: it never hides a page.
 */
export type Stage = JobLevel;

export const STAGE_COOKIE = "stage";

export const stages: { key: Stage; label: string }[] = [
  { key: "intern", label: "Student" },
  { key: "entry", label: "0–2 yrs" },
  { key: "mid", label: "Mid level" },
  { key: "senior", label: "Senior" },
];

export function isStage(value: unknown): value is Stage {
  return stages.some((s) => s.key === value);
}

/** The reader's chosen stage, or null when they haven't picked one. Reads a cookie: render inside <Suspense>. */
export async function getStage(): Promise<Stage | null> {
  const value = (await cookies()).get(STAGE_COOKIE)?.value;
  return isStage(value) ? value : null;
}

export type HomeSection = "visualize" | "learn" | "roadmaps" | "contribute" | "jobs" | "launchpad";

/** Homepage section order for each stage. No stage keeps the original order. Launchpad goes last until its weekly boards fill up. */
export function homeSections(stage: Stage | null): HomeSection[] {
  switch (stage) {
    case "intern":
      return ["visualize", "roadmaps", "contribute", "learn", "jobs", "launchpad"];
    case "entry":
      return ["visualize", "jobs", "roadmaps", "learn", "contribute", "launchpad"];
    case "mid":
      return ["learn", "jobs", "roadmaps", "contribute", "visualize", "launchpad"];
    case "senior":
      return ["learn", "jobs", "contribute", "roadmaps", "visualize", "launchpad"];
    default:
      return ["visualize", "learn", "roadmaps", "contribute", "jobs", "launchpad"];
  }
}
