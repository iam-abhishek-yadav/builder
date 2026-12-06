import type { Metadata } from "next";
import { SITE_NAME } from "./site";

/** Search engines (Bing flags it explicitly) cut titles past ~70 characters and descriptions past ~160. */
export const TITLE_MAX = 70;
export const DESCRIPTION_MAX = 160;
const SUFFIX = ` · ${SITE_NAME}`;

type PageMeta = {
  /**
   * Shown in the tab and search results. Give several, most descriptive first: the first that fits
   * in TITLE_MAX is used, with " · Builder One Stop" appended when that still fits.
   */
  title: string | string[];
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
export function pageMetadata({ title, description: rawDescription, path, socialTitle, type = "website", publishedTime, modifiedTime, tags }: PageMeta): Metadata {
  const options = Array.isArray(title) ? title : [title];
  const picked = fitTitle(options);
  const description = fitDescription(rawDescription);
  const shareTitle = socialTitle ?? options[options.length - 1];
  return {
    title: picked,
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

/** First option that fits with the site suffix, else the first that fits alone, else the shortest. */
export function fitTitle(options: string[]): Metadata["title"] {
  for (const t of options) {
    if (t.length + SUFFIX.length <= TITLE_MAX) return t;
    if (t.length <= TITLE_MAX) return { absolute: t };
  }
  return { absolute: options.reduce((a, b) => (b.length < a.length ? b : a)) };
}

/** Whole sentences up to DESCRIPTION_MAX; if that leaves it short (wasted snippet space), cut at a word. */
export function fitDescription(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= DESCRIPTION_MAX) return clean;
  let out = "";
  for (const sentence of clean.split(/(?<=[.!?])\s+/)) {
    const next = `${out} ${sentence}`.trim();
    if (next.length > DESCRIPTION_MAX) break;
    out = next;
  }
  if (out.length >= DESCRIPTION_MAX * 0.7) return out;
  const cut = clean.slice(0, DESCRIPTION_MAX - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

/** Metadata for a slug that matched nothing: titled, and kept out of the index. */
export const notFoundMetadata = (title: string): Metadata => ({ title, robots: { index: false } });
