import type { JobLevel, JobRole } from "@/db/schema";
import { jobCities, jobLevels, jobRoles } from "./classify";
import type { JobFilters } from "./queries";

/** Lowercase words joined by dashes, ASCII only. */
export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const UUID = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** A job's page: readable words for search, then the id, e.g. /jobs/backend-engineer-at-razorpay-<uuid>. */
export function jobPath(job: { id: string; title: string; company: string }) {
  const words = slugify(`${job.title} at ${job.company}`).slice(0, 90).replace(/-+$/, "");
  return `/jobs/${words ? `${words}-` : ""}${job.id}`;
}

/** The job id at the end of a /jobs/[slug] segment, or null. */
export function jobIdFromSlug(slug: string) {
  return UUID.exec(slug)?.[1]?.toLowerCase() ?? null;
}

export const companyPath = (company: string) => `/jobs/at/${slugify(company)}`;

// ---- Landing pages: /jobs/in/[place] and /jobs/in/[place]/[facet] ----

/** "india" is everything on the board (India plus remote). */
export const landingPlaces = [
  { key: "india", label: "India", where: undefined },
  { key: "remote", label: "Remote", where: "remote" },
  ...jobCities.map((c) => ({ key: c.key, label: c.label, where: c.key })),
] as const;

/** A job's main place: its first matched city, else Remote, else India. */
export function jobPlace(job: { cities: string[]; remote: boolean }) {
  return (
    landingPlaces.find((p) => p.key !== "india" && p.key !== "remote" && job.cities.includes(p.key)) ??
    landingPlaces[job.remote ? 1 : 0]
  );
}

/** How each role reads in a heading: "Backend developer jobs". */
const roleNoun: Record<JobRole, string> = {
  software: "Software engineer",
  backend: "Backend developer",
  frontend: "Frontend developer",
  fullstack: "Full stack developer",
  mobile: "Mobile developer",
  devops: "DevOps & SRE",
  "data-ml": "Data science & ML",
  security: "Security engineer",
  qa: "QA & SDET",
  design: "Product designer",
  product: "Product manager",
};

/** Level facets use the words people search for. */
const levelFacets: { key: string; level: JobLevel; label: string }[] = [
  { key: "internships", level: "intern", label: "Internships" },
  { key: "fresher", level: "entry", label: "Fresher & entry-level" },
  { key: "mid-level", level: "mid", label: "Mid-level" },
  { key: "senior", level: "senior", label: "Senior" },
];

export type Landing = {
  path: string;
  filters: Omit<JobFilters, "page">;
  /** Page heading, e.g. "Backend developer jobs in Bengaluru". */
  heading: string;
  /** What the jobs are, for sentences: "backend developer jobs". */
  noun: string;
  /** "in Bengaluru", "open to India" for remote. */
  where: string;
  placeKey: string;
  facetKey?: string;
};

/** Resolves a landing URL's segments, or null when they don't name one. */
export function parseLanding(placeKey: string, facetKey?: string): Landing | null {
  const place = landingPlaces.find((p) => p.key === placeKey);
  if (!place) return null;
  const remote = place.key === "remote";
  const where = remote ? "open to India" : `in ${place.label}`;
  const base = { placeKey, facetKey, filters: { where: place.where } as Omit<JobFilters, "page"> };
  const headed = (noun: string, heading: string) => ({ ...base, noun, heading, where, path: landingPath(placeKey, facetKey) });

  if (!facetKey) {
    return headed("tech jobs", remote ? "Remote tech jobs open to India" : `Tech jobs in ${place.label}`);
  }
  const role = jobRoles.find((r) => r.key === facetKey);
  if (role) {
    const noun = `${roleNoun[role.key]} jobs`;
    const l = headed(lowerFirst(noun), remote ? `Remote ${lowerFirst(noun)}` : `${noun} in ${place.label}`);
    l.filters = { ...l.filters, role: role.key };
    return l;
  }
  const level = levelFacets.find((l) => l.key === facetKey);
  if (level) {
    const noun = level.level === "intern" ? "Tech internships" : `${level.label} tech jobs`;
    const l = headed(lowerFirst(noun), remote ? `Remote ${lowerFirst(noun)}` : `${noun} in ${place.label}`);
    l.filters = { ...l.filters, level: level.level };
    return l;
  }
  return null;
}

/** "Backend developer jobs" → "backend developer jobs", but "DevOps & SRE jobs" and "QA & SDET jobs" keep their case. */
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^DevOps/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export const landingPath = (placeKey: string, facetKey?: string) => `/jobs/in/${placeKey}${facetKey ? `/${facetKey}` : ""}`;

/** Every facet key a place can have, with its filter, for related links and the sitemap. */
export const landingFacets = [
  ...jobRoles.map((r) => ({ key: r.key as string, label: roleNoun[r.key], filter: { role: r.key } as Partial<JobFilters> })),
  ...levelFacets.map((l) => ({ key: l.key, label: l.label, filter: { level: l.level } as Partial<JobFilters> })),
];

/** The landing facet key for a level, e.g. "intern" → "internships". */
export const levelFacetKey = (level: JobLevel) => levelFacets.find((l) => l.level === level)!.key;

export const levelLabel = Object.fromEntries(jobLevels.map((l) => [l.key, l.label])) as Record<JobLevel, string>;
export const roleLabel = Object.fromEntries(jobRoles.map((r) => [r.key, r.label])) as Record<JobRole, string>;
