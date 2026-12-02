import "server-only";
import { cacheLife, cacheTag } from "next/cache";

// LeetCode has no official API. This uses the public GraphQL endpoint its own site
// uses, which only needs a username for these fields. It is undocumented and may change,
// so every caller must cope with a thrown error (show the card as unavailable).

const ENDPOINT = "https://leetcode.com/graphql";

export const leetcodeTags = {
  user: (username: string) => `leetcode:${username.toLowerCase()}`,
};

export type Difficulty = "easy" | "medium" | "hard";

export type LeetCodeStats = {
  username: string;
  avatar: string | null;
  ranking: number | null;
  solved: { all: number } & Record<Difficulty, number>;
  total: { all: number } & Record<Difficulty, number>;
  contest: { rating: number; globalRanking: number; topPercentage: number | null; attended: number } | null;
  /** Null when the builder's calendar is private. */
  calendar: { maxStreak: number; activeDays: number } | null;
};

type Counts = { difficulty: string; count: number }[];

const MAIN_QUERY = `query builderLeetCodeStats($username: String!) {
  allQuestionsCount { difficulty count }
  matchedUser(username: $username) {
    username
    profile { userAvatar ranking }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
}`;

const CONTEST_QUERY = `query builderLeetCodeContest($username: String!) {
  userContestRanking(username: $username) { rating globalRanking topPercentage attendedContestsCount }
}`;

// Separate request: a private calendar makes LeetCode null out the whole matchedUser.
const CALENDAR_QUERY = `query builderLeetCodeCalendar($username: String!) {
  matchedUser(username: $username) { userCalendar { streak totalActiveDays } }
}`;

async function gql<T>(query: string, username: string): Promise<{ data?: T; errors?: { message: string }[] }> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: "https://leetcode.com",
      "User-Agent": "Mozilla/5.0 (compatible; BuilderOneStop/1.0)",
    },
    body: JSON.stringify({ query, variables: { username } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`LeetCode responded ${res.status}`);
  return res.json();
}

function toCounts(list: Counts) {
  const get = (d: string) => list.find((c) => c.difficulty === d)?.count ?? 0;
  return { all: get("All"), easy: get("Easy"), medium: get("Medium"), hard: get("Hard") };
}

/**
 * Live, uncached lookup. Returns null when the user does not exist; throws when
 * LeetCode can't be reached or answers unexpectedly. Used to check a username on save.
 */
export async function fetchLeetCodeStats(username: string): Promise<LeetCodeStats | null> {
  type Main = {
    allQuestionsCount: Counts;
    matchedUser: {
      username: string;
      profile: { userAvatar: string | null; ranking: number | null } | null;
      submitStatsGlobal: { acSubmissionNum: Counts };
    } | null;
  };
  type Contest = {
    userContestRanking: { rating: number; globalRanking: number; topPercentage: number | null; attendedContestsCount: number } | null;
  };
  type Calendar = { matchedUser: { userCalendar: { streak: number; totalActiveDays: number } | null } | null };

  const [main, contest, calendar] = await Promise.all([
    gql<Main>(MAIN_QUERY, username),
    gql<Contest>(CONTEST_QUERY, username).catch(() => null),
    gql<Calendar>(CALENDAR_QUERY, username).catch(() => null),
  ]);

  if (!main.data?.allQuestionsCount) throw new Error(main.errors?.[0]?.message ?? "Unexpected LeetCode response");
  const u = main.data.matchedUser;
  if (!u) return null;

  const c = contest?.data?.userContestRanking;
  const cal = calendar?.data?.matchedUser?.userCalendar;
  return {
    username: u.username,
    avatar: u.profile?.userAvatar ?? null,
    ranking: u.profile?.ranking ?? null,
    solved: toCounts(u.submitStatsGlobal.acSubmissionNum),
    total: toCounts(main.data.allQuestionsCount),
    // Only contest takers have a rating worth showing.
    contest:
      c && c.attendedContestsCount > 0
        ? { rating: Math.round(c.rating), globalRanking: c.globalRanking, topPercentage: c.topPercentage, attended: c.attendedContestsCount }
        : null,
    calendar: cal ? { maxStreak: cal.streak, activeDays: cal.totalActiveDays } : null,
  };
}

/** Cached for hours so profile views don't hit LeetCode. Throws if LeetCode is unreachable (not cached). */
export async function getLeetCodeStats(username: string) {
  "use cache";
  cacheTag(leetcodeTags.user(username));
  cacheLife("hours");
  return fetchLeetCodeStats(username);
}

/** Accepts a bare username or a pasted profile URL (leetcode.com/u/name or leetcode.com/name). */
export function parseLeetCodeUsername(input: string) {
  const v = input.trim();
  const m = v.match(/^(?:https?:\/\/)?(?:www\.)?leetcode\.com\/(?:u\/)?([^/?#\s]+)\/?(?:[?#].*)?$/i);
  return (m ? m[1] : v).replace(/^@/, "");
}

export function leetcodeProfileUrl(username: string) {
  return `https://leetcode.com/u/${encodeURIComponent(username)}/`;
}
