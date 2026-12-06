import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

/** Structured data (schema.org JSON-LD) shared across pages. */

export const abs = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path === "/" ? "" : path}`);

export const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/** Site-wide graph for the root layout: who publishes the site, and the site itself. */
export const siteGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORG_ID,
      name: SITE_NAME,
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.png`, width: 512, height: 512 },
    },
    {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": ORG_ID },
    },
  ],
};

/** Breadcrumb trail; the last item is the current page. Home is added first. */
export function breadcrumbs(trail: [name: string, path: string][]) {
  const items: [string, string][] = [["Home", "/"], ...trail];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })),
  };
}

/** An interactive or structured learning page (visualizer, roadmap, problem sheet). */
export function learningResource({
  name,
  description,
  path,
  resourceType,
  teaches,
  about,
  level,
  dateModified,
  extra,
}: {
  name: string;
  description: string;
  path: string;
  resourceType: string;
  teaches?: string | string[];
  about?: string[];
  level?: "Beginner" | "Intermediate" | "Advanced";
  dateModified?: Date | string | null;
  extra?: Record<string, unknown>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    "@id": `${abs(path)}#resource`,
    name,
    description,
    url: abs(path),
    image: `${abs(path)}/opengraph-image`,
    learningResourceType: resourceType,
    ...(teaches ? { teaches } : {}),
    ...(about?.length ? { about: about.map((a) => ({ "@type": "DefinedTerm", name: a })) } : {}),
    ...(level ? { educationalLevel: level } : {}),
    ...(dateModified ? { dateModified: new Date(dateModified).toISOString() } : {}),
    inLanguage: "en",
    isAccessibleForFree: true,
    provider: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    ...extra,
  };
}
