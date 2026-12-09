import "server-only";
import type { JobSourceKind } from "@/db/schema";
import { htmlToMarkdown } from "./description";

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
  /** The posting's text as Markdown, when the provider sends it. */
  description: string | null;
};

const TIMEOUT_MS = 20_000;

/** A refusal worth retrying later: HTTP 429, or a "try again later" page instead of JSON. */
class RateLimited extends Error {}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(status === 404 ? "Board not found. Check the board name." : `Provider returned HTTP ${status}`);
  }
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "BuilderOneStop-JobFeed/1.0" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (res.status === 429) throw new RateLimited("The site is rate-limiting requests");
  if (!res.ok) throw new HttpError(res.status);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new RateLimited("The site answered with a page instead of data (likely rate-limited)");
  }
}

function date(value: unknown, fallback = new Date()) {
  const d = new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// ---- Greenhouse: https://developers.greenhouse.io/job-board.html ----
type GreenhouseJob = {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string };
  first_published?: string;
  updated_at?: string;
  /** Entity-escaped HTML, sent with ?content=true. */
  content?: string;
};

async function greenhouse(token: string): Promise<RawJob[]> {
  const data = (await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`)) as { jobs?: GreenhouseJob[] };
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
    description: htmlToMarkdown(j.content),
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
  description?: string;
  lists?: { text?: string; content?: string }[];
  additional?: string;
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
};

const INTERVAL: Record<string, string> = {
  "per-year-salary": "/year",
  "per-month-salary": "/month",
  "per-hour-wage": "/hour",
  "per-week-salary": "/week",
  "per-day-wage": "/day",
};

/** "₹12L–₹18L /year" style text from Lever's structured salary range. */
function leverSalary(r: LeverJob["salaryRange"]): string | null {
  if (!r || (!r.min && !r.max) || !r.currency) return null;
  const fmt = new Intl.NumberFormat(r.currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: r.currency,
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const range = r.min && r.max && r.min !== r.max ? `${fmt.format(r.min)}–${fmt.format(r.max)}` : fmt.format((r.min || r.max)!);
  return `${range}${INTERVAL[r.interval ?? ""] ? ` ${INTERVAL[r.interval ?? ""]}` : ""}`;
}

/** Lever splits a posting into an intro, titled lists, and a closing section. */
function leverHtml(j: LeverJob) {
  const lists = (j.lists ?? []).map((l) => `<h3>${l.text ?? ""}</h3><ul>${l.content ?? ""}</ul>`).join("");
  return `${j.description ?? ""}${lists}${j.additional ?? ""}`;
}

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
    salary: leverSalary(j.salaryRange),
    description: htmlToMarkdown(leverHtml(j)),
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
  descriptionHtml?: string;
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
        description: htmlToMarkdown(j.descriptionHtml),
      };
    });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Like getJson, but backs off and retries while the site rate-limits. Other errors fail at once. */
async function getJsonRetry(url: string, tries = 6): Promise<unknown> {
  for (let i = 1; ; i++) {
    try {
      return await getJson(url);
    } catch (e) {
      if (!(e instanceof RateLimited) || i >= tries) throw e;
      await sleep(5000 * i);
    }
  }
}

// ---- Amazon: the JSON behind amazon.jobs search (not an official API). Token: country code, e.g. "IND". ----
type AmazonJob = {
  id_icims: string;
  title: string;
  job_path: string;
  job_category?: string;
  normalized_location?: string;
  location?: string;
  country_code?: string;
  posted_date?: string;
  is_intern?: boolean | null;
  job_schedule_type?: string;
  description?: string;
  basic_qualifications?: string;
  preferred_qualifications?: string;
};

function amazonHtml(j: AmazonJob) {
  const part = (title: string, html?: string) => (html?.trim() ? `<h3>${title}</h3><p>${html}</p>` : "");
  return `${j.description ?? ""}${part("Basic qualifications", j.basic_qualifications)}${part("Preferred qualifications", j.preferred_qualifications)}`;
}
type AmazonPage = { hits?: number; jobs?: AmazonJob[] };

/** amazon.jobs categories that can hold tech roles; the title classifier does the rest. */
const AMAZON_TECH = new Set([
  "Software Development",
  "Data Science",
  "Applied Science",
  "Research Science",
  "Business Intelligence",
  "Operations, IT, & Support Engineering",
  "Systems, Quality, & Security Engineering",
  "Project/Program/Product Management--Technical",
  "Database Administration",
  "Hardware Development",
  "Design",
]);

async function amazon(token: string): Promise<RawJob[]> {
  const country = token.toUpperCase();
  const out: RawJob[] = [];
  for (let offset = 0; offset < 10_000; offset += 100) {
    const page = (await getJsonRetry(
      `https://www.amazon.jobs/en/search.json?country=${encodeURIComponent(country)}&result_limit=100&offset=${offset}&sort=recent`,
    )) as AmazonPage;
    if (!Array.isArray(page.jobs)) throw new Error("Unexpected response from Amazon");
    for (const j of page.jobs) {
      if (!AMAZON_TECH.has(str(j.job_category))) continue;
      out.push({
        externalId: String(j.id_icims),
        title: str(j.title),
        location: str(j.normalized_location) || str(j.location),
        countries: j.country_code ? [j.country_code] : [],
        remote: false,
        employmentType: j.is_intern ? "Intern" : str(j.job_schedule_type),
        applyUrl: `https://www.amazon.jobs${j.job_path}`,
        postedAt: date(j.posted_date),
        salary: null,
        description: htmlToMarkdown(amazonHtml(j)),
      });
    }
    if (page.jobs.length < 100 || offset + 100 >= (page.hits ?? 0)) break;
  }
  return out;
}

// ---- Eightfold career sites (Microsoft, Netflix). Token: "<career host>@<company domain>". ----
// Newer sites expose a search API (PCSX) that can filter to India; older ones only list everything.
type EightfoldJob = {
  id: number;
  name: string;
  locations?: string[];
  location?: string;
  work_location_option?: string;
  t_create?: number;
  canonicalPositionUrl?: string;
  job_description?: string;
};
type EightfoldPage = { count?: number; positions?: EightfoldJob[] };

function eightfoldParts(token: string) {
  const [host, domain] = token.split("@");
  if (!host || !domain) throw new Error("Use <career host>@<domain>, e.g. explore.jobs.netflix.net@netflix.com");
  return { host, domain };
}

type PcsxJob = {
  id: number;
  name: string;
  locations?: string[];
  standardizedLocations?: string[];
  postedTs?: number;
  creationTs?: number;
  workLocationOption?: string;
  positionUrl?: string;
};
type PcsxPage = { data?: { count?: number; positions?: PcsxJob[] } };

/** The PCSX search, filtered to India. Returns null when the site doesn't offer it. */
async function eightfoldSearch(host: string, domain: string): Promise<RawJob[] | null> {
  const out: RawJob[] = [];
  for (let start = 0; start < 3_000; ) {
    let page: PcsxPage;
    try {
      page = (await getJsonRetry(
        `https://${host}/api/pcsx/search?domain=${encodeURIComponent(domain)}&query=&location=India&start=${start}`,
      )) as PcsxPage;
    } catch (e) {
      if (start === 0 && e instanceof HttpError && e.status === 403) return null;
      throw e;
    }
    const positions = page.data?.positions;
    if (!Array.isArray(positions)) throw new Error("Unexpected response from the careers site");
    for (const j of positions) {
      const locations = (j.locations ?? []).map(str).filter(Boolean);
      const ts = j.postedTs ?? j.creationTs;
      out.push({
        externalId: String(j.id),
        title: str(j.name),
        // Locations read "Country, State, City".
        location: locations.join("; "),
        countries: (j.standardizedLocations ?? []).map(str).filter(Boolean),
        remote: j.workLocationOption === "remote",
        employmentType: "",
        applyUrl: `https://${host}${j.positionUrl ?? `/careers/job/${j.id}`}`,
        postedAt: date(ts ? ts * 1000 : undefined),
        salary: null,
        // The search API doesn't include the posting's text.
        description: null,
      });
    }
    start += positions.length;
    if (positions.length === 0 || start >= (page.data?.count ?? 0)) break;
    await sleep(600);
  }
  return out;
}

async function eightfold(token: string): Promise<RawJob[]> {
  const { host, domain } = eightfoldParts(token);
  const searched = await eightfoldSearch(host, domain);
  if (searched) return searched;

  const out: RawJob[] = [];
  // The older API lists every job worldwide, 10 at a time, and rate-limits quickly, so go gently.
  for (let start = 0; start < 3_000; start += 10) {
    const page = (await getJsonRetry(
      `https://${host}/api/apply/v2/jobs?domain=${encodeURIComponent(domain)}&num=10&start=${start}`,
    )) as EightfoldPage;
    if (!Array.isArray(page.positions)) throw new Error("Unexpected response from the careers site");
    for (const j of page.positions) {
      const locations = (j.locations?.length ? j.locations : [j.location ?? ""]).map(str).filter(Boolean);
      out.push({
        externalId: String(j.id),
        title: str(j.name),
        location: locations.join("; "),
        // Locations read "City,Country".
        countries: locations.map((l) => str(l.split(",").at(-1))).filter(Boolean),
        remote: j.work_location_option === "remote",
        employmentType: "",
        applyUrl: str(j.canonicalPositionUrl) || `https://${host}/careers/job/${j.id}`,
        postedAt: date(j.t_create ? j.t_create * 1000 : undefined),
        salary: null,
        description: htmlToMarkdown(j.job_description),
      });
    }
    if (page.positions.length < 10 || start + 10 >= (page.count ?? 0)) break;
    await sleep(600);
  }
  return out;
}

export const providers: Record<JobSourceKind, { label: string; boardUrl: (token: string) => string; fetch: (token: string) => Promise<RawJob[]> }> = {
  greenhouse: { label: "Greenhouse", boardUrl: (t) => `https://boards.greenhouse.io/${t}`, fetch: greenhouse },
  lever: { label: "Lever", boardUrl: (t) => `https://jobs.lever.co/${t}`, fetch: lever },
  ashby: { label: "Ashby", boardUrl: (t) => `https://jobs.ashbyhq.com/${t}`, fetch: ashby },
  amazon: { label: "Amazon Jobs", boardUrl: (t) => `https://www.amazon.jobs/en/search?country=${t}`, fetch: amazon },
  eightfold: { label: "Eightfold", boardUrl: (t) => `https://${t.split("@")[0]}/careers`, fetch: eightfold },
};
