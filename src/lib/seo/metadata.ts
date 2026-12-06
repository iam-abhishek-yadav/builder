import type { Metadata } from "next";
import { SITE_NAME } from "./site";

type PageMeta = {
  /** Shown in the tab and search results; the layout appends " · Builder One Stop". */
  title: string;
  description: string;
  /** Path of the canonical URL, e.g. /learn/dsa. Query strings that only filter a list should be left out. */
  path: string;
  /** Title for share cards, when it should differ from the tab title. */
  socialTitle?: string;
  type?: "website" | "article";
  publishedTime?: Date | string | null;
  modifiedTime?: Date | string | null;
  tags?: string[];
};

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : undefined);

/**
 * Metadata for a public page: title, description, canonical URL, and full Open Graph / Twitter
 * fields. A page's `openGraph` replaces the layout's entirely (shallow merge), so every field is
 * set here rather than relying on the layout. Share images come from opengraph-image files.
 */
export function pageMetadata({ title, description, path, socialTitle, type = "website", publishedTime, modifiedTime, tags }: PageMeta): Metadata {
  const shareTitle = socialTitle ?? title;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: "en_US",
      url: path,
      title: shareTitle,
      description,
      ...(type === "article" ? { publishedTime: iso(publishedTime), modifiedTime: iso(modifiedTime), tags } : {}),
    },
    twitter: { card: "summary_large_image", title: shareTitle, description },
  };
}

/** Metadata for a slug that matched nothing: titled, and kept out of the index. */
export const notFoundMetadata = (title: string): Metadata => ({ title, robots: { index: false } });
