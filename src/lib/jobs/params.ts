import type { JobLevel, JobRole } from "@/db/schema";
import { jobCities, jobExperience, jobLevels, jobRoles, type JobExperienceKey } from "./classify";
import type { JobFilters } from "./queries";

type RawParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";

/** Reads /jobs search params, dropping anything unknown. */
export function parseJobFilters(params: RawParams): JobFilters {
  const role = one(params.role);
  const level = one(params.level);
  const where = one(params.where);
  const exp = one(params.exp);
  const q = one(params.q).slice(0, 80);
  const page = Math.min(Math.max(Number.parseInt(one(params.page), 10) || 1, 1), 100);
  return {
    role: jobRoles.some((r) => r.key === role) ? (role as JobRole) : undefined,
    level: jobLevels.some((l) => l.key === level) ? (level as JobLevel) : undefined,
    exp: jobExperience.some((e) => e.key === exp) ? (exp as JobExperienceKey) : undefined,
    where: where === "remote" || jobCities.some((c) => c.key === where) ? where : undefined,
    q: q || undefined,
    sort: one(params.sort) === "new" ? "new" : undefined,
    page,
  };
}

/** A /jobs URL for the given filters (page 1 unless set). */
export function jobsHref(filters: Partial<JobFilters>) {
  const sp = new URLSearchParams();
  if (filters.q) sp.set("q", filters.q);
  if (filters.where) sp.set("where", filters.where);
  if (filters.role) sp.set("role", filters.role);
  if (filters.level) sp.set("level", filters.level);
  if (filters.exp) sp.set("exp", filters.exp);
  if (filters.sort) sp.set("sort", filters.sort);
  if (filters.page && filters.page > 1) sp.set("page", String(filters.page));
  const qs = sp.toString();
  return qs ? `/jobs?${qs}` : "/jobs";
}
