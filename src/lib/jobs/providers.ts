import "server-only";
import type { JobSourceKind } from "@/db/schema";
import { classifyRole } from "./classify";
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

/** A posting the database already holds, seen again; providers skip its detail call. */
export type SeenJob = { externalId: string; known: true };

export type FetchOptions = {
  /** External ids already stored for this source. Providers with per-job detail calls skip these. */
  known?: ReadonlySet<string>;
  /** Only check that the board answers: one page, no detail calls. */
  probe?: boolean;
};

const TIMEOUT_MS = 20_000;

/** A refusal worth retrying later: HTTP 429, or a "try again later" page instead of JSON. */
class RateLimited extends Error {}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(status === 404 ? "Board not found. Check the board name." : `Provider returned HTTP ${status}`);
  }
}

/** Fetches JSON; pass a body to POST it as JSON. */
async function getJson(url: string, body?: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      accept: "application/json",
      "user-agent": "BuilderOneStop-JobFeed/1.0",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  // 502/503 here is almost always a busy or throttling site (Workday's edge answers 503 when it is).
  if (res.status === 429 || res.status === 502 || res.status === 503) throw new RateLimited(`The site is busy or rate-limiting requests (HTTP ${res.status})`);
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
async function getJsonRetry(url: string, body?: unknown, tries = 6): Promise<unknown> {
  for (let i = 1; ; i++) {
    try {
      return await getJson(url, body);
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

/** Runs fn over items, a few at a time, keeping order. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// ---- Workday career sites (the JSON behind *.myworkdayjobs.com). Token: "<host>/<site>". ----
// e.g. "nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite". The list has only titles, so
// tech-looking titles get a detail call for the description, exact date and full locations.
type WorkdayFacetValue = { descriptor?: string; id?: string; count?: number; facetParameter?: string; values?: WorkdayFacetValue[] };
type WorkdayFacet = { facetParameter?: string; values?: WorkdayFacetValue[] };
type WorkdayPosting = { title?: string; externalPath?: string; postedOn?: string; bulletFields?: string[] };
type WorkdayPage = { total?: number; jobPostings?: WorkdayPosting[]; facets?: WorkdayFacet[] };
type WorkdayDetail = {
  jobPostingInfo?: {
    title?: string;
    jobDescription?: string;
    location?: string;
    additionalLocations?: string[];
    startDate?: string;
    postedOn?: string;
    timeType?: string;
    remoteType?: string;
    jobReqId?: string;
    externalUrl?: string;
    country?: { descriptor?: string };
    jobRequisitionLocation?: { country?: { alpha2Code?: string } };
  };
};

export function workdayParts(token: string) {
  const m = /^([\w-]+\.wd\d+\.myworkdayjobs\.com)\/([\w-]+)$/i.exec(token);
  if (!m) throw new Error("Use <host>/<site>, e.g. nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite");
  return { host: m[1].toLowerCase(), tenant: m[1].split(".")[0].toLowerCase(), site: m[2] };
}

/**
 * The facet filter that narrows a Workday site to India. Sites name their facets differently: some
 * have a country value called "India", some only list sites ("India, Bengaluru", "India - Pune").
 * A country facet can also be patchier than the site list, so take whichever covers more postings.
 */
function workdayIndiaFacet(facets: WorkdayFacet[]): Record<string, string[]> | null {
  const groups = new Map<string, WorkdayFacetValue[]>();
  const walk = (param: string | undefined, values: WorkdayFacetValue[] = []) => {
    for (const v of values) {
      if (v.facetParameter) walk(v.facetParameter, v.values);
      else if (param && v.id && v.descriptor) groups.set(param, [...(groups.get(param) ?? []), v]);
    }
  };
  for (const f of facets) walk(f.facetParameter, f.values);
  let best: { param: string; ids: string[]; total: number } | null = null;
  for (const [param, values] of groups) {
    const india = values.filter((v) => /\bindia\b/i.test(v.descriptor!));
    const total = india.reduce((n, v) => n + (v.count ?? 0), 0);
    if (india.length && (!best || total > best.total)) best = { param, ids: india.map((v) => v.id!), total };
  }
  return best ? { [best.param]: best.ids } : null;
}

/** "Posted Today", "Posted Yesterday", "Posted 3 Days Ago", "Posted 30+ Days Ago". */
function workdayPostedOn(text = "") {
  const days = /today/i.test(text) ? 0 : /yesterday/i.test(text) ? 1 : Number(/(\d+)/.exec(text)?.[1] ?? Number.NaN);
  return Number.isNaN(days) ? new Date() : new Date(Date.now() - days * 86_400_000);
}

async function workday(token: string, opts: FetchOptions = {}): Promise<(RawJob | SeenJob)[]> {
  const { host, tenant, site } = workdayParts(token);
  const api = `https://${host}/wday/cxs/${tenant}/${site}`;
  const search = (appliedFacets: Record<string, string[]>, offset: number, searchText = "") =>
    getJsonRetry(`${api}/jobs`, { appliedFacets, limit: 20, offset, searchText }) as Promise<WorkdayPage>;

  const first = await search({}, 0);
  if (!Array.isArray(first.jobPostings)) throw new Error("Unexpected response from Workday");
  if (opts.probe) return [];
  const facet = workdayIndiaFacet(first.facets ?? []);
  // Without an India facet, a text search for India is the next best narrowing; the location
  // classifier drops anything that doesn't fit.
  const applied = facet ?? {};
  const text = facet ? "" : "India";

  const postings: WorkdayPosting[] = [];
  // Workday caps a search at 2,000 results.
  for (let offset = 0; offset < 2_000; offset += 20) {
    const page = await search(applied, offset, text);
    if (!Array.isArray(page.jobPostings)) throw new Error("Unexpected response from Workday");
    postings.push(...page.jobPostings);
    if (page.jobPostings.length < 20 || offset + 20 >= (page.total ?? 0)) break;
    await sleep(300);
  }

  const tech = postings.filter((p) => p.externalPath && p.title && classifyRole(p.title));
  // The list's id is the requisition id (the first bullet), which matches what a detail call stores.
  const listId = (p: WorkdayPosting) => str(p.bulletFields?.[0]) || p.externalPath!;
  const seen: SeenJob[] = tech.filter((p) => opts.known?.has(listId(p))).map((p) => ({ externalId: listId(p), known: true }));
  const fresh = tech.filter((p) => !opts.known?.has(listId(p)));
  // Workday throttles hard, so detail calls go two at a time with a pause.
  const jobs = await mapLimit(fresh, 2, async (p): Promise<RawJob> => {
    let info: WorkdayDetail["jobPostingInfo"];
    await sleep(250);
    try {
      info = ((await getJsonRetry(`${api}${p.externalPath}`)) as WorkdayDetail).jobPostingInfo;
    } catch {
      // A posting that vanished between the list and the detail call: keep what the list said.
    }
    const location = [info?.location, ...(info?.additionalLocations ?? [])].map(str).filter(Boolean).join("; ");
    return {
      externalId: listId(p),
      title: str(info?.title) || str(p.title),
      // Paths read /job/<location>/<slug>, which beats nothing when the detail call failed.
      location: location || decodeURIComponent(p.externalPath!.split("/")[2] ?? "").replace(/-+/g, " "),
      countries: [info?.jobRequisitionLocation?.country?.alpha2Code, info?.country?.descriptor].map(str).filter(Boolean),
      remote: /remote/i.test(str(info?.remoteType)),
      employmentType: str(info?.timeType),
      applyUrl: str(info?.externalUrl) || `https://${host}/${site}${p.externalPath}`,
      postedAt: info?.startDate ? date(`${info.startDate}T00:00:00Z`) : workdayPostedOn(p.postedOn),
      salary: null,
      description: htmlToMarkdown(info?.jobDescription),
    };
  });
  return [...seen, ...jobs];
}

// ---- SmartRecruiters: https://developers.smartrecruiters.com/docs/posting-api. Token: company id. ----
type SrPosting = {
  id: string;
  name: string;
  releasedDate?: string;
  location?: { city?: string; region?: string; country?: string; remote?: boolean; fullLocation?: string };
  typeOfEmployment?: { label?: string };
};
type SrDetail = {
  postingUrl?: string;
  jobAd?: { sections?: Record<string, { title?: string; text?: string } | undefined> };
};

async function smartrecruiters(token: string, opts: FetchOptions = {}): Promise<(RawJob | SeenJob)[]> {
  const base = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(token)}/postings`;
  const postings: SrPosting[] = [];
  for (let offset = 0; offset < 5_000; offset += 100) {
    const page = (await getJsonRetry(`${base}?country=in&limit=100&offset=${offset}`)) as { totalFound?: number; content?: SrPosting[] };
    if (!Array.isArray(page.content)) throw new Error("Unexpected response from SmartRecruiters");
    postings.push(...page.content);
    if (opts.probe) return [];
    if (page.content.length < 100 || offset + 100 >= (page.totalFound ?? 0)) break;
  }

  const tech = postings.filter((p) => p.id && p.name && classifyRole(p.name));
  const seen: SeenJob[] = tech.filter((p) => opts.known?.has(p.id)).map((p) => ({ externalId: p.id, known: true }));
  const fresh = await mapLimit(tech.filter((p) => !opts.known?.has(p.id)), 4, async (p): Promise<RawJob> => {
    let detail: SrDetail = {};
    try {
      detail = (await getJsonRetry(`${base}/${encodeURIComponent(p.id)}`)) as SrDetail;
    } catch {}
    const sections = detail.jobAd?.sections ?? {};
    const html = ["jobDescription", "qualifications", "additionalInformation"]
      .map((k) => sections[k])
      .filter((s) => s?.text)
      .map((s) => `${s!.title ? `<h3>${s!.title}</h3>` : ""}${s!.text}`)
      .join("");
    const loc = p.location ?? {};
    return {
      externalId: p.id,
      title: str(p.name),
      // fullLocation reads "bengaluru, , India" when the region is blank.
      location: (str(loc.fullLocation) || [loc.city, loc.region, loc.country].map(str).join(", "))
        .split(",")
        .map(str)
        .filter(Boolean)
        .map((w) => w.replace(/^\p{Ll}/u, (c) => c.toUpperCase()))
        .join(", "),
      countries: loc.country ? [loc.country] : [],
      remote: loc.remote === true,
      employmentType: str(p.typeOfEmployment?.label),
      applyUrl: str(detail.postingUrl) || `https://jobs.smartrecruiters.com/${encodeURIComponent(token)}/${p.id}`,
      postedAt: date(p.releasedDate),
      salary: null,
      description: htmlToMarkdown(html),
    };
  });
  return [...seen, ...fresh];
}

// ---- Workable: the public careers-widget feed. Token: account name in apply.workable.com/<name>. ----
type WorkableJob = {
  title?: string;
  shortcode?: string;
  employment_type?: string;
  telecommuting?: boolean;
  url?: string;
  published_on?: string;
  country?: string;
  city?: string;
  state?: string;
  locations?: { country?: string; countryCode?: string; city?: string; region?: string; hidden?: boolean }[];
  description?: string;
};

async function workable(token: string): Promise<RawJob[]> {
  const data = (await getJson(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(token)}?details=true`)) as {
    jobs?: WorkableJob[];
  };
  if (!Array.isArray(data.jobs)) throw new Error("Unexpected response from Workable");
  return data.jobs
    .filter((j) => j.shortcode && j.title)
    .map((j) => {
      const all: NonNullable<WorkableJob["locations"]> = j.locations?.length ? j.locations : [{ city: j.city, region: j.state, country: j.country }];
      return {
        externalId: j.shortcode!,
        title: str(j.title),
        // Hidden locations aren't shown, but their countries still say who can apply.
        location: all
          .filter((l) => !l.hidden)
          .map((l) => [l.city, l.region, l.country].map(str).filter(Boolean).join(", "))
          .filter(Boolean)
          .join("; "),
        countries: all.map((l) => str(l.countryCode) || str(l.country)).filter(Boolean),
        remote: j.telecommuting === true,
        employmentType: str(j.employment_type),
        applyUrl: str(j.url) || `https://apply.workable.com/j/${j.shortcode}`,
        postedAt: date(j.published_on),
        salary: null,
        description: htmlToMarkdown(j.description),
      };
    });
}

export const providers: Record<JobSourceKind, { label: string; boardUrl: (token: string) => string; fetch: (token: string, opts?: FetchOptions) => Promise<(RawJob | SeenJob)[]> }> = {
  greenhouse: { label: "Greenhouse", boardUrl: (t) => `https://boards.greenhouse.io/${t}`, fetch: greenhouse },
  lever: { label: "Lever", boardUrl: (t) => `https://jobs.lever.co/${t}`, fetch: lever },
  ashby: { label: "Ashby", boardUrl: (t) => `https://jobs.ashbyhq.com/${t}`, fetch: ashby },
  amazon: { label: "Amazon Jobs", boardUrl: (t) => `https://www.amazon.jobs/en/search?country=${t}`, fetch: amazon },
  eightfold: { label: "Eightfold", boardUrl: (t) => `https://${t.split("@")[0]}/careers`, fetch: eightfold },
  workday: { label: "Workday", boardUrl: (t) => `https://${t}`, fetch: workday },
  smartrecruiters: { label: "SmartRecruiters", boardUrl: (t) => `https://jobs.smartrecruiters.com/${t}`, fetch: smartrecruiters },
  workable: { label: "Workable", boardUrl: (t) => `https://apply.workable.com/${t}`, fetch: workable },
};
