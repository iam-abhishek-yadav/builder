import type { MetadataRoute } from "next";
import { mazeAlgorithms } from "@/lib/dsa/maze/content";
import { pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { problemCategories } from "@/lib/dsa/problems/content";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";
import { concepts, HOW_IT_WORKS_PATH } from "@/lib/internals/content";
import { landingCount, MIN_INDEXED_JOBS } from "@/lib/jobs/landing";
import { companyPath, jobPath, landingFacets, landingPath, landingPlaces } from "@/lib/jobs/pages";
import { getCompanies, getLandingCounts, getSitemapJobs } from "@/lib/jobs/queries";
import { SITE_URL } from "@/lib/seo/site";
import { getSitemapEntries } from "@/lib/seo/sitemap-queries";

type Entry = MetadataRoute.Sitemap[number];

const page = (path: string, extra: Omit<Entry, "url"> = {}): Entry => ({
  url: `${SITE_URL}${path}`,
  ...extra,
});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ articles, roadmaps, sheets, projects }, jobs, companies, counts] = await Promise.all([
    getSitemapEntries(),
    getSitemapJobs(),
    getCompanies(),
    getLandingCounts(),
  ]);
  // Landing pages with enough open jobs to be worth a search result.
  const landings = landingPlaces.flatMap((p) =>
    [undefined, ...landingFacets.map((f) => f.key)]
      .filter((f) => landingCount(counts, p.key, f) >= MIN_INDEXED_JOBS)
      .map((f) => landingPath(p.key, f)),
  );
  // A list page changes when anything in it does.
  const latest = (rows: { updatedAt: Date }[]) =>
    rows.length ? new Date(Math.max(...rows.map((r) => r.updatedAt.getTime()))) : undefined;

  return [
    page("/", { changeFrequency: "daily", priority: 1 }),
    page("/launchpad", { changeFrequency: "daily", priority: 0.8, lastModified: latest(projects) }),
    page("/learn", { changeFrequency: "weekly", priority: 0.8, lastModified: latest(articles) }),
    page("/learn/dsa", { changeFrequency: "monthly", priority: 0.8 }),
    page(HOW_IT_WORKS_PATH, { changeFrequency: "monthly", priority: 0.8 }),
    ...concepts.map((c) => page(`${HOW_IT_WORKS_PATH}/${c.slug}`, { changeFrequency: "monthly", priority: 0.8 })),
    page("/roadmaps", { changeFrequency: "weekly", priority: 0.7, lastModified: latest(roadmaps) }),
    page("/practice", { changeFrequency: "weekly", priority: 0.7, lastModified: latest(sheets) }),
    page("/jobs", { changeFrequency: "daily", priority: 0.7 }),
    ...landings.map((path) => page(path, { changeFrequency: "daily", priority: 0.6 })),
    ...companies.filter((c) => c.n >= MIN_INDEXED_JOBS).map((c) => page(companyPath(c.company), { changeFrequency: "daily", priority: 0.5 })),
    ...jobs.map((j) => page(jobPath(j), { lastModified: j.updatedAt, changeFrequency: "weekly", priority: 0.5 })),
    page("/contribute", { changeFrequency: "daily", priority: 0.6 }),
    page("/contribute/programs", { changeFrequency: "monthly", priority: 0.4 }),
    ...sortingAlgorithms.map((a) =>
      page(`/learn/dsa/sorting/${a.slug}`, {
        changeFrequency: "monthly",
        priority: 0.7,
      }),
    ),
    ...searchingAlgorithms.map((a) =>
      page(`/learn/dsa/searching/${a.slug}`, {
        changeFrequency: "monthly",
        priority: 0.7,
      }),
    ),
    ...pathfindingAlgorithms.map((a) =>
      page(`/learn/dsa/pathfinding/${a.slug}`, {
        changeFrequency: "monthly",
        priority: 0.7,
      }),
    ),
    ...mazeAlgorithms.map((a) =>
      page(`/learn/dsa/maze-generation/${a.slug}`, {
        changeFrequency: "monthly",
        priority: 0.7,
      }),
    ),
    ...problemCategories.flatMap((c) =>
      c.problems.map((p) =>
        page(`/learn/dsa/${c.slug}/${p.slug}`, {
          changeFrequency: "monthly",
          priority: 0.7,
        }),
      ),
    ),
    ...articles.map((a) =>
      page(`/learn/${a.slug}`, { lastModified: a.updatedAt, priority: 0.7 }),
    ),
    ...roadmaps.map((r) =>
      page(`/roadmaps/${r.slug}`, { lastModified: r.updatedAt, priority: 0.6 }),
    ),
    ...sheets.map((s) =>
      page(`/practice/${s.slug}`, { lastModified: s.updatedAt, priority: 0.6 }),
    ),
    ...projects.map((p) =>
      page(`/p/${p.slug}`, { lastModified: p.updatedAt, priority: 0.5 }),
    ),
  ];
}
