import type { OssIssueKind } from "@/db/schema";

export type IssueFilters = {
  /** Language slug, e.g. "typescript". Checked against the database, not a fixed list. */
  lang?: string;
  kind?: OssIssueKind;
  /** Only issues opened in the last week. */
  fresh?: boolean;
  /** Include issues someone is assigned to or has a PR for. */
  taken?: boolean;
  q?: string;
  /** "new" is pure newest-first. Unset is Top picks: newest first, with each repo's issues spread out. */
  sort?: "new";
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";

/** Reads /contribute search params, dropping anything malformed. */
export function parseIssueFilters(params: RawParams): IssueFilters {
  const lang = one(params.lang).toLowerCase();
  const kind = one(params.kind);
  const q = one(params.q).slice(0, 80);
  const page = Math.min(Math.max(Number.parseInt(one(params.page), 10) || 1, 1), 100);
  return {
    lang: /^[a-z0-9-]{1,40}$/.test(lang) ? lang : undefined,
    kind: kind === "first" || kind === "help" ? kind : undefined,
    fresh: one(params.fresh) === "1" || undefined,
    taken: one(params.taken) === "1" || undefined,
    q: q || undefined,
    sort: one(params.sort) === "new" ? "new" : undefined,
    page,
  };
}

/** A /contribute URL for the given filters (page 1 unless set). */
export function contributeHref(filters: Partial<IssueFilters>) {
  const sp = new URLSearchParams();
  if (filters.q) sp.set("q", filters.q);
  if (filters.lang) sp.set("lang", filters.lang);
  if (filters.kind) sp.set("kind", filters.kind);
  if (filters.fresh) sp.set("fresh", "1");
  if (filters.taken) sp.set("taken", "1");
  if (filters.sort) sp.set("sort", filters.sort);
  if (filters.page && filters.page > 1) sp.set("page", String(filters.page));
  const qs = sp.toString();
  return qs ? `/contribute?${qs}` : "/contribute";
}
