import "server-only";
import type { Metadata } from "next";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import type { LinkGroup } from "@/components/jobs/jobs-landing";
import { jobCities } from "./classify";
import { companyPath, landingFacets, landingPath, landingPlaces, parseLanding, roleLabel, slugify, type Landing } from "./pages";
import { getCompanies, getJobs, getLandingCounts, getSliceSummary, type JobFilters, type SliceSummary } from "./queries";

export type Faq = { q: string; a: string };

const n = (x: number) => x.toLocaleString("en-IN");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
/** "A, B and C". */
const andList = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? ""));
const cityLabel = (key: string) => jobCities.find((c) => c.key === key)?.label ?? key;

const HOW_TO_APPLY: Faq = {
  q: "How do I apply?",
  a: "Open a role and choose Apply. It takes you to the company's own careers page, so your application goes straight to them. We don't collect applications or charge anything.",
};

/** Questions people search for about a slice of the board, answered from live numbers. */
function sliceFaqs(s: SliceSummary, opts: { noun: string; where: string; filters: Omit<JobFilters, "page"> }): Faq[] {
  if (s.total === 0) return [];
  const { noun, where, filters } = opts;
  const faqs: Faq[] = [
    {
      q: `How many ${noun} are open ${where}?`,
      a: `${plural(s.total, "open role")} right now${s.week ? `, ${n(s.week)} of them posted in the last 7 days` : ""}. We check each company's careers site daily and remove roles once they close.`,
    },
  ];
  if (!filters.company && s.companies.length) {
    faqs.push({
      q: `Which companies are hiring for ${noun} ${where}?`,
      a: `The most open roles are at ${andList(s.companies.map((c) => `${c.name} (${n(c.n)})`))}.`,
    });
  }
  if (!filters.where && s.cities.length) {
    faqs.push({
      q: `Which cities have the most ${noun}?`,
      a: `${andList(s.cities.map((c) => `${cityLabel(c.key)} (${n(c.n)})`))}.${s.remote ? ` ${plural(s.remote, "role is", "roles are")} remote and open to India.` : ""}`,
    });
  }
  if (!filters.role && s.roles.length > 1) {
    faqs.push({
      q: filters.company ? `What roles is ${filters.company} hiring for?` : `What kinds of roles are open?`,
      a: `${andList(s.roles.map((r) => `${roleLabel[r.key as keyof typeof roleLabel]} (${n(r.n)})`))}.`,
    });
  }
  if (!filters.level) {
    const early = (s.levels.intern ?? 0) + (s.levels.entry ?? 0);
    faqs.push({
      q: filters.company ? `Does ${filters.company} hire freshers in India?` : `Are there ${noun} for freshers ${where}?`,
      a: early
        ? `Yes: ${plural(s.levels.intern ?? 0, "internship")} and ${plural(s.levels.entry ?? 0, "fresher or entry-level role")} right now.`
        : "Not right now: the open roles are for people with some experience. New roles come in daily, so check back.",
    });
  }
  faqs.push(HOW_TO_APPLY);
  return faqs;
}

/** Pages with fewer open jobs than this stay out of search results and the sitemap. */
export const MIN_INDEXED_JOBS = 3;

/** Open jobs on a landing page, from getLandingCounts. */
export function landingCount(counts: Awaited<ReturnType<typeof getLandingCounts>>, place: string, facet?: string) {
  const f = facet ? landingFacets.find((x) => x.key === facet) : undefined;
  const key = f ? (f.filter.role ?? f.filter.level) : "all";
  return (key && counts[place]?.[key]) || 0;
}

/** "Razorpay, Atlassian and Stripe" from the first page of results. */
async function topCompanies(filters: Landing["filters"]) {
  const { jobs, total } = await getJobs({ ...filters, page: 1 });
  const names = [...new Set(jobs.map((j) => j.company))].slice(0, 3);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
  return { list, total };
}

export async function landingMetadata(placeKey: string, facetKey?: string): Promise<Metadata> {
  const landing = parseLanding(placeKey, facetKey);
  if (!landing) return notFoundMetadata("Jobs not found");
  const { list, total } = await topCompanies(landing.filters);
  const meta = pageMetadata({
    title: [`${landing.heading} (${total.toLocaleString("en-IN")} open)`, landing.heading],
    socialTitle: landing.heading,
    description: `${total.toLocaleString("en-IN")} open ${landing.noun} ${landing.where}${list ? ` at companies like ${list}` : ""}. Updated daily from company career sites. Apply directly.`,
    path: landing.path,
  });
  return total >= MIN_INDEXED_JOBS ? meta : { ...meta, robots: { index: false, follow: true } };
}

/** Heading, intro and related links for a landing page. Null when the URL names none. */
export async function landingContent(placeKey: string, facetKey?: string) {
  const landing = parseLanding(placeKey, facetKey);
  if (!landing) return null;
  const [counts, { list, total }, summary] = await Promise.all([getLandingCounts(), topCompanies(landing.filters), getSliceSummary(landing.filters)]);
  const place = landingPlaces.find((p) => p.key === placeKey)!;

  const link = (p: string, f?: string, label?: string) => ({ href: landingPath(p, f), label: label ?? parseLanding(p, f)!.heading, count: landingCount(counts, p, f) });
  const worth = (l: { count: number; href: string }) => l.count >= MIN_INDEXED_JOBS && l.href !== landing.path;

  const groups: LinkGroup[] = [
    {
      title: placeKey === "india" ? "By role" : `Roles ${landing.where}`,
      links: landingFacets.filter((f) => f.filter.role).map((f) => link(placeKey, f.key, f.label)).filter(worth),
    },
    {
      title: "By experience",
      links: landingFacets.filter((f) => f.filter.level).map((f) => link(placeKey, f.key, f.label)).filter(worth),
    },
    {
      title: facetKey ? "Same search elsewhere" : "By location",
      links: landingPlaces.map((p) => link(p.key, facetKey, p.key === "india" ? "All of India + remote" : p.label)).filter(worth),
    },
  ];

  const intro =
    total > 0
      ? `${total.toLocaleString("en-IN")} open ${landing.noun} ${landing.where}${list ? `, at companies like ${list}` : ""}. We check every company's careers site daily and drop roles once they close. You apply directly on the company's site.`
      : `No open ${landing.noun} ${landing.where} right now. New roles come in daily.`;

  const trail: [string, string][] = facetKey
    ? [
        [place.key === "india" ? "India" : place.label, landingPath(placeKey)],
        [landing.heading, landing.path],
      ]
    : [[landing.heading, landing.path]];

  const faqs = sliceFaqs(summary, { noun: landing.noun, where: landing.where, filters: landing.filters });
  return { landing, intro, groups, trail, faqs };
}

// ---- Company pages ----

export async function findCompany(slug: string) {
  const companies = await getCompanies();
  return companies.find((c) => slugify(c.company) === slug) ?? null;
}

export async function companyMetadata(slug: string): Promise<Metadata> {
  const found = await findCompany(slug);
  if (!found) return notFoundMetadata("Company not found");
  const meta = pageMetadata({
    title: [`${found.company} jobs in India & remote (${found.n} open)`, `${found.company} jobs`],
    socialTitle: `Jobs at ${found.company}`,
    description: `${found.n} open tech ${found.n === 1 ? "role" : "roles"} at ${found.company} in India and remote: engineering, data, design and product. Checked daily on ${found.company}'s careers site.`,
    path: companyPath(found.company),
  });
  return found.n >= MIN_INDEXED_JOBS ? meta : { ...meta, robots: { index: false, follow: true } };
}

/** Other companies hiring, biggest first, for the company page's sidebar. */
export async function otherCompanies(except: string, limit = 15) {
  const companies = await getCompanies();
  return companies
    .filter((c) => c.company.toLowerCase() !== except.toLowerCase())
    .slice(0, limit)
    .map((c) => ({ href: companyPath(c.company), label: c.company, count: c.n }));
}

/** FAQ for a company page. */
export async function companyFaqs(company: string) {
  const filters = { company };
  return sliceFaqs(await getSliceSummary(filters), { noun: `${company} jobs`, where: "in India and remote", filters });
}
