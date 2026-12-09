import "server-only";
import type { Metadata } from "next";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import type { LinkGroup } from "@/components/jobs/jobs-landing";
import { companyPath, landingFacets, landingPath, landingPlaces, parseLanding, slugify, type Landing } from "./pages";
import { getCompanies, getJobs, getLandingCounts } from "./queries";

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
  const [counts, { list, total }] = await Promise.all([getLandingCounts(), topCompanies(landing.filters)]);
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

  return { landing, intro, groups, trail };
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
