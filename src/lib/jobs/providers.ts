import "server-only";
import type { JobSourceKind } from "@/db/schema";

/** One posting from a provider, before classification. */
export type RawJob = {
  externalId: string;
  title: string;
  location: string;
  /** Countries the provider lists for the posting, when it gives them. */
  countries: string[];
  remote: boolean;
  employmentType: string;
  applyUrl: string;
  postedAt: Date;
  salary: string | null;
};

const TIMEOUT_MS = 20_000;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "BuilderOneStop-JobFeed/1.0" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (res.status === 404) throw new Error("Board not found. Check the board name.");
  if (!res.ok) throw new Error(`Provider returned HTTP ${res.status}`);
  return res.json();
}

function date(value: unknown, fallback = new Date()) {
  const d = new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// ---- Greenhouse: https://developers.greenhouse.io/job-board.html ----
type GreenhouseJob = { id: number; title: string; absolute_url: string; location?: { name?: string }; first_published?: string; updated_at?: string };

async function greenhouse(token: string): Promise<RawJob[]> {
  const data = (await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs`)) as { jobs?: GreenhouseJob[] };
  if (!Array.isArray(data.jobs)) throw new Error("Unexpected response from Greenhouse");
  return data.jobs.map((j) => ({
    externalId: String(j.id),
    title: str(j.title),
    location: str(j.location?.name),
    countries: [],
    remote: false,
    employmentType: "",
    applyUrl: str(j.absolute_url),
    postedAt: date(j.first_published ?? j.updated_at),
    salary: null,
  }));
}

// ---- Lever: https://github.com/lever/postings-api ----
type LeverJob = {
  id: string;
  text: string;
  hostedUrl: string;
  createdAt?: number;
  country?: string;
  workplaceType?: string;
  categories?: { location?: string; allLocations?: string[]; commitment?: string };
};

async function lever(token: string): Promise<RawJob[]> {
  const data = await getJson(`https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`);
  if (!Array.isArray(data)) throw new Error("Unexpected response from Lever");
  return (data as LeverJob[]).map((j) => ({
    externalId: j.id,
    title: str(j.text),
    location: (j.categories?.allLocations?.length ? j.categories.allLocations : [j.categories?.location ?? ""]).map(str).filter(Boolean).join("; "),
    countries: j.country ? [j.country] : [],
    remote: j.workplaceType === "remote",
    employmentType: str(j.categories?.commitment),
    applyUrl: str(j.hostedUrl),
    postedAt: date(j.createdAt),
    salary: null,
  }));
}

// ---- Ashby: https://developers.ashbyhq.com/docs/public-job-posting-api ----
type AshbyAddress = { postalAddress?: { addressCountry?: string } };
type AshbyJob = {
  id: string;
  title: string;
  location?: string;
  secondaryLocations?: { location?: string; address?: AshbyAddress }[];
  address?: AshbyAddress;
  isRemote?: boolean | null;
  workplaceType?: string | null;
  employmentType?: string;
  isListed?: boolean;
  jobUrl: string;
  publishedAt?: string;
  shouldDisplayCompensationOnJobPostings?: boolean;
  compensation?: { scrapeableCompensationSalarySummary?: string | null };
};

async function ashby(token: string): Promise<RawJob[]> {
  const data = (await getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}?includeCompensation=true`,
  )) as { jobs?: AshbyJob[] };
  if (!Array.isArray(data.jobs)) throw new Error("Unexpected response from Ashby");
  return data.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const secondary = j.secondaryLocations ?? [];
      return {
        externalId: j.id,
        title: str(j.title),
        location: [j.location, ...secondary.map((s) => s.location)].map(str).filter(Boolean).join("; "),
        countries: [j.address, ...secondary.map((s) => s.address)].map((a) => str(a?.postalAddress?.addressCountry)).filter(Boolean),
        remote: j.isRemote === true || j.workplaceType === "Remote",
        employmentType: str(j.employmentType),
        applyUrl: str(j.jobUrl),
        postedAt: date(j.publishedAt),
        salary: j.shouldDisplayCompensationOnJobPostings ? str(j.compensation?.scrapeableCompensationSalarySummary) || null : null,
      };
    });
}

export const providers: Record<JobSourceKind, { label: string; boardUrl: (token: string) => string; fetch: (token: string) => Promise<RawJob[]> }> = {
  greenhouse: { label: "Greenhouse", boardUrl: (t) => `https://boards.greenhouse.io/${t}`, fetch: greenhouse },
  lever: { label: "Lever", boardUrl: (t) => `https://jobs.lever.co/${t}`, fetch: lever },
  ashby: { label: "Ashby", boardUrl: (t) => `https://jobs.ashbyhq.com/${t}`, fetch: ashby },
};
