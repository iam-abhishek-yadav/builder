import type { OssIssueKind } from "@/db/schema";

/**
 * Beginner-label matching. Repos spell these many ways ("good first issue", "E-easy",
 * "difficulty: beginner", "🙋 help wanted"), so labels are normalized to plain words and
 * matched whole, never by substring ("I-lang-easy-decision" is not a beginner label).
 */
const PREFIX = String.raw`(?:e|d|difficulty|level|status|type|kind|good for|complexity|effort|exp|experience)`;
const FIRST = String.raw`good first (?:issues?|bugs?|prs?|contributions?|task)|good for (?:beginners?|newcomers?|new contributors?|first timers?)|first timers? (?:only|friendly)|first timers?|beginners?(?: friendly)?|newcomers?(?: friendly)?|starter|easy(?: fix| pick| first issue)?|low hanging fruit|good first|onboarding`;
const HELP = String.raw`help wanted|up for grabs|contributions? welcome|pr welcome|prs welcome|status help wanted`;

const FIRST_RE = new RegExp(`^(?:${PREFIX} )?(?:${FIRST})$`);
const HELP_RE = new RegExp(`^(?:${PREFIX} )?(?:${HELP})$`);

const normalize = (label: string) =>
  label
    .toLowerCase()
    .replace(/:[a-z0-9_+-]+:/g, " ") // emoji shortcodes, e.g. "good first issue :beginner:"
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "first" for beginner labels, "help" for help-wanted labels, null otherwise. */
export function labelKind(label: string): OssIssueKind | null {
  const n = normalize(label);
  if (!n) return null;
  if (FIRST_RE.test(n)) return "first";
  if (HELP_RE.test(n)) return "help";
  return null;
}

export const issueKinds: { key: OssIssueKind; label: string; description: string }[] = [
  { key: "first", label: "Good first issue", description: "Marked by maintainers as beginner-friendly" },
  { key: "help", label: "Help wanted", description: "Maintainers want outside help; may need more context" },
];

/** URL-safe key for a GitHub language name: "C++" → "cpp", "Jupyter Notebook" → "jupyter-notebook". */
export function languageSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/\+/g, "p")
    .replace(/#/g, "sharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const BOT_LOGINS = new Set(["dependabot", "renovate", "github-actions", "pre-commit-ci", "allcontributors", "snyk-bot", "greenkeeper", "imgbot", "weblate", "transifex-integration", "crowdin-bot", "codecov", "mergify", "copilot", "copilot-swe-agent"]);

/** True for automated accounts, whose activity doesn't show a repo is maintained. */
export function isBot(login: string | null | undefined, typename?: string | null) {
  if (typename === "Bot") return true;
  if (!login) return false;
  const l = login.toLowerCase();
  return l.endsWith("[bot]") || l.endsWith("-bot") || BOT_LOGINS.has(l);
}

const NAME_RE = /^[\w.-]{1,100}$/;

/** GitHub owner and repo names: letters, digits, "-", "_" and ".". */
export const isValidRepoRef = (r: { owner: string; name: string }) => NAME_RE.test(r.owner) && NAME_RE.test(r.name) && r.name !== "." && r.name !== "..";

/** { owner, name } from a GitHub repo URL or "owner/name"; null if it isn't one. */
export function parseRepoRef(input: string) {
  const m = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?].*)?$/i.exec(input.trim());
  if (!m) return null;
  const ref = { owner: m[1], name: m[2] };
  return isValidRepoRef(ref) ? ref : null;
}
