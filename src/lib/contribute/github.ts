import "server-only";
import type { OssIssueKind } from "@/db/schema";
import { isBot, isValidRepoRef, labelKind } from "./labels";

const ENDPOINT = "https://api.github.com/graphql";
/** Open beginner issues kept per repo, newest first. */
const ISSUES_PER_REPO = 30;

export type RepoRef = { owner: string; name: string };

export type FetchedIssue = {
  number: number;
  title: string;
  url: string;
  labels: string[];
  kind: OssIssueKind;
  comments: number;
  taken: boolean;
  openedAt: Date;
  activityAt: Date;
};

export type FetchedRepo =
  | { found: false }
  | {
      found: true;
      owner: string;
      name: string;
      description: string | null;
      language: string | null;
      stars: number;
      topics: string[];
      archived: boolean;
      lastHumanActivityAt: Date | null;
      issues: FetchedIssue[];
    };

// Repo owner and name are interpolated into the query, so only GitHub's own name characters pass.
export { isValidRepoRef };

/** GitHub gave up on the query (502/504): usually too heavy, so the caller retries smaller halves. */
class GitHubTimeout extends Error {}

/** GitHub is rate-limiting us. Not the repos' fault: the sync stops and leaves them for the next run. */
export class GitHubRateLimited extends Error {
  constructor(readonly waitMs: number) {
    super(`GitHub rate limit: try again in ${Math.ceil(waitMs / 60_000)} min`);
  }
}

/** The longest a rate-limited request waits before one retry; longer waits fail the batch instead. */
const MAX_RATE_LIMIT_WAIT_MS = 75_000;

function rateLimitWaitMs(headers: Headers) {
  const retryAfter = Number(headers.get("retry-after"));
  if (retryAfter > 0) return retryAfter * 1000;
  if (headers.get("x-ratelimit-remaining") === "0") {
    const reset = Number(headers.get("x-ratelimit-reset")) * 1000;
    if (reset > Date.now()) return reset - Date.now() + 1000;
  }
  return 60_000;
}

async function graphql<T>(query: string): Promise<{ data: T; errors?: { type?: string; path?: string[]; message: string }[] }> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "builder-one-stop" },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
    if (res.status === 502 || res.status === 504) throw new GitHubTimeout(`GitHub ${res.status}: query timed out`);
    // Rate limits (403/429): GitHub says how long to wait (retry-after, or the reset time when the
    // hourly budget is spent); without either, its docs say wait at least a minute. Wait once,
    // capped, so a sync run can't sit out its whole time limit on one batch.
    if (res.status === 403 || res.status === 429) {
      const wait = rateLimitWaitMs(res.headers);
      if (attempt < 1 && wait <= MAX_RATE_LIMIT_WAIT_MS) {
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      throw new GitHubRateLimited(wait);
    }
    // Other server errors: wait briefly and retry.
    if (res.status >= 500 && attempt < 2) {
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const body = await res.json();
    // Missing repos come back as NOT_FOUND errors next to the data; anything else with no data is fatal.
    if (!body.data) throw new Error(body.errors?.[0]?.message ?? "GitHub returned no data");
    return body;
  }
}

type MetaNode = {
  nameWithOwner: string;
  isArchived: boolean;
  description: string | null;
  stargazerCount: number;
  primaryLanguage: { name: string } | null;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
  labels: { nodes: { name: string }[] };
  defaultBranchRef: {
    target: { history?: { nodes: { committedDate: string; author: { name: string | null; user: { login: string } | null } | null }[] } } | null;
  } | null;
  pullRequests: { nodes: { mergedAt: string | null; author: { __typename: string; login: string } | null }[] };
};

type IssueNode = {
  number: number;
  title: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  locked: boolean;
  comments: { totalCount: number };
  assignees: { totalCount: number };
  labels: { nodes: { name: string }[] };
  closedByPullRequestsReferences: { totalCount: number };
};

const META_FIELDS = `
  nameWithOwner isArchived description stargazerCount
  primaryLanguage { name }
  repositoryTopics(first: 6) { nodes { topic { name } } }
  labels(first: 100) { nodes { name } }
  defaultBranchRef { target { ... on Commit { history(first: 10) { nodes { committedDate author { name user { login } } } } } } }
  pullRequests(states: MERGED, first: 10, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { mergedAt author { __typename login } } }`;

const issueFields = (labels: string[]) => `
  issues(states: OPEN, first: ${ISSUES_PER_REPO}, labels: ${JSON.stringify(labels)}, orderBy: { field: CREATED_AT, direction: DESC }) {
    nodes {
      number title url createdAt updatedAt locked
      comments { totalCount } assignees { totalCount }
      labels(first: 10) { nodes { name } }
      closedByPullRequestsReferences(first: 1, includeClosedPrs: false) { totalCount }
    }
  }`;

/** Runs one aliased query for the items; on a GitHub timeout splits them in half and tries again. */
async function queryAliased<T>(items: { alias: string; text: string }[]): Promise<Record<string, T | null>> {
  if (!items.length) return {};
  try {
    return (await graphql<Record<string, T | null>>(`{ ${items.map((x) => `${x.alias}: ${x.text}`).join("\n")} }`)).data;
  } catch (e) {
    if (!(e instanceof GitHubTimeout) || items.length === 1) throw e;
    const mid = Math.ceil(items.length / 2);
    const [a, b] = [await queryAliased<T>(items.slice(0, mid)), await queryAliased<T>(items.slice(mid))];
    return { ...a, ...b };
  }
}

const repoQuery = (alias: string, r: RepoRef, fields: string) => ({ alias, text: `repository(owner: "${r.owner}", name: "${r.name}") {${fields}}` });

/** Latest merged PR or default-branch commit by a person; bots don't count. */
function lastHumanActivity(meta: MetaNode): Date | null {
  let latest = 0;
  for (const pr of meta.pullRequests.nodes) {
    if (!pr.mergedAt || isBot(pr.author?.login, pr.author?.__typename)) continue;
    latest = Math.max(latest, Date.parse(pr.mergedAt));
  }
  for (const c of meta.defaultBranchRef?.target?.history?.nodes ?? []) {
    const login = c.author?.user?.login;
    if (isBot(login) || (!login && /\bbot\b|\[bot\]/i.test(c.author?.name ?? ""))) continue;
    latest = Math.max(latest, Date.parse(c.committedDate));
  }
  return latest ? new Date(latest) : null;
}

/** An issue with no activity (comments, edits, labels) for this long counts as stale. */
const STALE_ISSUE_DAYS = 365;

function toIssue(n: IssueNode): FetchedIssue | null {
  if (n.locked) return null;
  const openedAt = new Date(n.createdAt);
  if (Date.now() - Date.parse(n.updatedAt) > STALE_ISSUE_DAYS * 86_400_000) return null;
  const names = n.labels.nodes.map((l) => l.name);
  const kinds = names.map(labelKind);
  if (!kinds.some(Boolean)) return null;
  // Beginner labels first, so cards show the meaningful one.
  const labels = [...names.filter((_, i) => kinds[i]), ...names.filter((_, i) => !kinds[i])].slice(0, 6);
  return {
    number: n.number,
    title: n.title.slice(0, 300),
    url: n.url,
    labels,
    kind: kinds.includes("first") ? "first" : "help",
    comments: n.comments.totalCount,
    taken: n.assignees.totalCount > 0 || n.closedByPullRequestsReferences.totalCount > 0,
    openedAt,
    activityAt: new Date(n.updatedAt),
  };
}

/**
 * Fetches a batch of repos (≈25) in two GraphQL calls: first metadata, activity and label
 * names, then open issues carrying the repo's own beginner labels. Repos that GitHub can't
 * find come back as { found: false }; a failed call throws, so the caller changes nothing.
 * `fetchIssuesFor` decides which repos get the second call (active ones).
 */
export async function fetchRepos(refs: RepoRef[], fetchIssuesFor: (meta: { archived: boolean; lastHumanActivityAt: Date | null }) => boolean) {
  const valid = refs.filter(isValidRepoRef);
  const out = new Map<RepoRef, FetchedRepo>();
  for (const r of refs) if (!isValidRepoRef(r)) out.set(r, { found: false });
  if (!valid.length) return out;

  const meta = await queryAliased<MetaNode>(valid.map((r, i) => repoQuery(`r${i}`, r, META_FIELDS)));

  const issueRefs: { i: number; labels: string[] }[] = [];
  valid.forEach((r, i) => {
    const m = meta[`r${i}`];
    if (!m) return;
    const labels = m.labels.nodes.map((l) => l.name).filter((n) => labelKind(n));
    if (labels.length && fetchIssuesFor({ archived: m.isArchived, lastHumanActivityAt: lastHumanActivity(m) })) issueRefs.push({ i, labels });
  });

  const issues = await queryAliased<{ issues: { nodes: (IssueNode | null)[] } }>(
    issueRefs.map(({ i, labels }) => repoQuery(`r${i}`, valid[i], issueFields(labels))),
  );

  valid.forEach((r, i) => {
    const m = meta[`r${i}`];
    if (!m) {
      out.set(r, { found: false });
      return;
    }
    const [owner, name] = m.nameWithOwner.split("/");
    out.set(r, {
      found: true,
      owner,
      name,
      description: m.description?.slice(0, 400) || null,
      language: m.primaryLanguage?.name ?? null,
      stars: m.stargazerCount,
      topics: m.repositoryTopics.nodes.map((t) => t.topic.name),
      archived: m.isArchived,
      lastHumanActivityAt: lastHumanActivity(m),
      // GitHub can return null for an issue it won't show (deleted, hidden as spam).
      issues: (issues[`r${i}`]?.issues.nodes ?? [])
        .filter((n): n is IssueNode => n !== null)
        .map(toIssue)
        .filter((x) => x !== null),
    });
  });
  return out;
}
