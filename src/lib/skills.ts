/**
 * The skills readiness is scored on: every track skill and every problem pattern. Articles and
 * roadmap steps are tagged with these names so study plans can schedule them by weakness.
 * Client-safe.
 */

import { patterns } from "@/lib/review/patterns";
import { tracks } from "@/lib/review/tracks";

export const readinessSkills: string[] = [...new Set<string>([...tracks.flatMap((t) => t.skills), ...patterns])];

const byLower = new Map(readinessSkills.map((s) => [s.toLowerCase(), s]));

/** The catalog spelling of a skill name, or null when it isn't one. Case is ignored. */
export const canonicalSkill = (name: string) => byLower.get(name.trim().toLowerCase()) ?? null;
