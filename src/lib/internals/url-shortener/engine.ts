/**
 * A URL shortener simulator that follows the "Design a URL shortener" article: a shared Redis
 * counter hands out blocks of numbers, a number is mixed and written in base62, the row goes
 * to Postgres and a copy to Redis, opens read Redis first, and clicks go to a queue.
 * A scenario is a list of actions. `simulate` turns it into steps, each a full snapshot.
 */

export type Node = "browser" | "appA" | "appB" | "counter" | "cache" | "db" | "queue";
export type Server = "A" | "B";

export type Action =
  | { type: "create"; url: string; server?: Server; expiresInMin?: number; alias?: string }
  /** Open a link: `link` is the index of a link created earlier in the scenario, or `code` is typed. */
  | { type: "open"; link?: number; code?: string }
  /** The Redis copy of a link expires (after an hour) or is evicted. Postgres still has the row. */
  | { type: "evict"; link: number }
  | { type: "wait"; minutes: number }
  | { type: "crash"; server: Server }
  | { type: "redirect"; status: 301 | 302 }
  /** The click worker totals what is on the queue. */
  | { type: "worker" };

export type Scenario = { redirect: 301 | 302; actions: Action[] };

export type Row = { code: string; url: string; number: number | null; expiresAt: number | null };
export type CacheEntry = { code: string; url: string; expiresAt: number };

export type State = {
  /** Minutes since the scenario started. */
  now: number;
  counter: number;
  blocks: Record<Server, { next: number; last: number } | null>;
  rows: Row[];
  cache: CacheEntry[];
  /** Links the browser has a remembered 301 for. */
  browser: { code: string; url: string }[];
  queue: string[];
  clicks: Record<string, number>;
  redirect: 301 | 302;
};

export type Hop = { from: Node; to: Node; label: string };

export type Step = State & {
  message: string;
  hop: Hop | null;
  /** Node to highlight when nothing moved. */
  focus: Node | null;
  /** A short result shown with the step, e.g. a status code. */
  result: { text: string; tone: "ok" | "error" | "info" } | null;
  /** Row or cache code to highlight. */
  lit: string | null;
};

export const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const CODE_LENGTH = 6;
const B62 = BigInt(62);
const ZERO = BigInt(0);
const SPACE = B62 ** BigInt(CODE_LENGTH);
/** Odd and not a multiple of 31, so it is coprime with 62^6: every number maps to a different code. */
const MIX = BigInt(1_580_030_173);
const CACHE_TTL_MIN = 60;
const BLOCK = 1000;

export function base62(n: number | bigint, width = 0) {
  let x = BigInt(n);
  let out = "";
  do {
    out = ALPHABET[Number(x % B62)] + out;
    x /= B62;
  } while (x > ZERO);
  return out.padStart(width, "0");
}

/** The secret mix from the article: multiply by an odd constant inside the 6-character range. */
export function mixed(n: number) {
  return (BigInt(n) * MIX) % SPACE;
}

export function codeFor(n: number) {
  return base62(mixed(n), CODE_LENGTH);
}

const app = (s: Server): Node => (s === "A" ? "appA" : "appB");
const short = (code: string) => `short.ly/${code}`;

export function simulate({ redirect, actions }: Scenario, startCounter = 125_000): Step[] {
  const state: State = { now: 0, counter: startCounter, blocks: { A: null, B: null }, rows: [], cache: [], browser: [], queue: [], clicks: {}, redirect };
  const created: string[] = [];
  const steps: Step[] = [];

  const push = (message: string, opts: { hop?: Hop; focus?: Node; result?: Step["result"]; lit?: string } = {}) =>
    steps.push({
      ...structuredClone(state),
      message,
      hop: opts.hop ?? null,
      focus: opts.focus ?? null,
      result: opts.result ?? null,
      lit: opts.lit ?? null,
    });

  const expireCache = () => {
    state.cache = state.cache.filter((c) => c.expiresAt > state.now);
  };

  push("Two app servers, one Redis (a counter and a cache), one Postgres, and a queue for clicks. Nothing has been shortened yet.");

  for (const a of actions) {
    switch (a.type) {
      case "create": {
        const s = a.server ?? "A";
        push(`The browser asks server ${s} to shorten ${a.url}.`, { hop: { from: "browser", to: app(s), label: "POST /v1/links" } });
        if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(a.url)) {
          push(`Server ${s} only keeps http and https URLs. "${a.url}" is not one, so nothing is stored.`, {
            hop: { from: app(s), to: "browser", label: "400 Bad Request" },
            result: { text: "400 Bad Request", tone: "error" },
          });
          break;
        }
        let code: string;
        let number: number | null = null;
        if (a.alias) {
          if (state.rows.some((r) => r.code === a.alias)) {
            push(`"${a.alias}" is already taken. A chosen name follows the same unique rule as a generated code.`, {
              hop: { from: app(s), to: "browser", label: "409 Conflict" },
              result: { text: "409 Conflict", tone: "error" },
            });
            break;
          }
          code = a.alias;
          push(`"${a.alias}" was chosen by the user. It contains a hyphen, so it can never collide with a generated 6-character code. No number is needed.`, { focus: app(s) });
        } else {
          const block = state.blocks[s];
          if (!block || block.next > block.last) {
            state.counter += BLOCK;
            state.blocks[s] = { next: state.counter - BLOCK + 1, last: state.counter };
            push(
              `Server ${s} ${block ? "has used up its block" : "has no block of numbers yet"}, so it asks Redis for one. INCRBY is atomic: Redis returns ${state.counter.toLocaleString("en-US")}, so server ${s} now owns ${(state.counter - BLOCK + 1).toLocaleString("en-US")} to ${state.counter.toLocaleString("en-US")}. No other server can get these.`,
              { hop: { from: app(s), to: "counter", label: `INCRBY counter ${BLOCK}` } },
            );
          }
          const b = state.blocks[s]!;
          number = b.next++;
          code = codeFor(number);
          push(
            `Server ${s} takes ${number.toLocaleString("en-US")} from its block, in memory. It mixes the number with a secret (× ${MIX.toLocaleString("en-US")} mod 62⁶ = ${mixed(number).toLocaleString("en-US")}) so neighbours can't be guessed, then writes it in base62: "${code}".`,
            { focus: app(s) },
          );
        }
        const expiresAt = a.expiresInMin ? state.now + a.expiresInMin : null;
        state.rows.push({ code, url: a.url, number, expiresAt });
        push(`Postgres inserts the row. The primary key on code is the uniqueness check that counts: a repeated code would be rejected here.`, {
          hop: { from: app(s), to: "db", label: `INSERT ('${code}', …)` },
          lit: code,
        });
        const ttl = Math.min(CACHE_TTL_MIN, expiresAt === null ? Infinity : expiresAt - state.now);
        state.cache.push({ code, url: a.url, expiresAt: state.now + ttl });
        push(`Server ${s} copies the pair into Redis before it answers. The person who made the link will open it right away, and that open shouldn't wait on the database.`, {
          hop: { from: app(s), to: "cache", label: `SET l:${code} EX ${ttl * 60}` },
          lit: code,
        });
        created.push(code);
        push(`The short link is ready: ${short(code)}.`, {
          hop: { from: app(s), to: "browser", label: "201 Created" },
          result: { text: `201 · ${short(code)}`, tone: "ok" },
          lit: code,
        });
        break;
      }

      case "open": {
        const code = a.code ?? created[a.link ?? created.length - 1];
        if (!code) break;
        const remembered = state.browser.find((b) => b.code === code);
        if (remembered) {
          push(
            `The browser remembers the 301 for ${short(code)} and goes straight to ${remembered.url}. Our servers never see this click: it isn't counted, and if the link is changed or expires, this browser won't find out.`,
            { focus: "browser", result: { text: "301 (from browser cache)", tone: "info" }, lit: code },
          );
          break;
        }
        push(`Someone opens ${short(code)}.`, { hop: { from: "browser", to: "appA", label: `GET /${code}` } });
        expireCache();
        let entry = state.cache.find((c) => c.code === code);
        if (entry) {
          push(`Redis has it. Memory answers in well under a millisecond, and Postgres is never touched.`, {
            hop: { from: "appA", to: "cache", label: `GET l:${code} → hit` },
            lit: code,
          });
        } else {
          push(`Redis doesn't have this code, so this open is a cache miss.`, { hop: { from: "appA", to: "cache", label: `GET l:${code} → miss` } });
          const row = state.rows.find((r) => r.code === code);
          if (!row) {
            push(`Postgres has no row with this code either. Looking it up by primary key is an index lookup, not a scan.`, {
              hop: { from: "appA", to: "db", label: `SELECT … WHERE code='${code}'` },
            });
            push(`Unknown code.`, { hop: { from: "appA", to: "browser", label: "404 Not Found" }, result: { text: "404 Not Found", tone: "error" } });
            break;
          }
          push(`Postgres finds the row by primary key.`, { hop: { from: "appA", to: "db", label: `SELECT … WHERE code='${code}'` }, lit: code });
          const ttl = Math.max(0, Math.min(CACHE_TTL_MIN, row.expiresAt === null ? Infinity : row.expiresAt - state.now));
          if (ttl > 0) {
            entry = { code, url: row.url, expiresAt: state.now + ttl };
            state.cache.push(entry);
            push(`The pair is copied into Redis for ${ttl} minutes, so the next open skips the database.`, {
              hop: { from: "appA", to: "cache", label: `SET l:${code} EX ${ttl * 60}` },
              lit: code,
            });
          } else {
            entry = { code, url: row.url, expiresAt: state.now };
          }
        }
        const row = state.rows.find((r) => r.code === code)!;
        if (row.expiresAt !== null && row.expiresAt <= state.now) {
          push(`The link expired, so the answer is 410 Gone rather than 404: the code existed, and it is not coming back.`, {
            hop: { from: "appA", to: "browser", label: "410 Gone" },
            result: { text: "410 Gone", tone: "error" },
            lit: code,
          });
          break;
        }
        state.queue.push(code);
        push(`The click is appended to a queue. Counting it later keeps the redirect fast, and a viral link never becomes one locked row.`, {
          hop: { from: "appA", to: "queue", label: `append ${code}` },
        });
        if (state.redirect === 301) state.browser.push({ code, url: row.url });
        push(
          state.redirect === 302
            ? `302 Found with Location: ${row.url}. The browser follows it. Because it's a 302, the next click on this link comes back to us.`
            : `301 Moved Permanently with Location: ${row.url}. The browser follows it and remembers it: the next click on this link will skip us entirely.`,
          {
            hop: { from: "appA", to: "browser", label: `${state.redirect} → ${new URL(row.url).hostname}` },
            result: { text: `${state.redirect} → ${row.url}`, tone: "ok" },
            lit: code,
          },
        );
        break;
      }

      case "evict": {
        const code = created[a.link];
        state.cache = state.cache.filter((c) => c.code !== code);
        push(`The Redis copy of ${code} is gone: its hour ran out, or Redis needed the memory. Postgres still has the row, so nothing is lost.`, { focus: "cache" });
        break;
      }

      case "wait":
        state.now += a.minutes;
        expireCache();
        push(`${a.minutes >= 120 ? `${a.minutes / 60} hours pass` : a.minutes >= 60 ? "An hour passes" : `${a.minutes} minutes pass`}. Cache copies older than their lifetime drop out, and links past their expiry stop working.`, {
          focus: "cache",
        });
        break;

      case "crash": {
        const b = state.blocks[a.server];
        state.blocks[a.server] = null;
        push(
          b && b.next <= b.last
            ? `Server ${a.server} crashes and restarts. The rest of its block, ${b.next.toLocaleString("en-US")} to ${b.last.toLocaleString("en-US")}, is never used. Gaps are harmless; overlaps would not be, and blocks never overlap.`
            : `Server ${a.server} crashes and restarts with no block.`,
          { focus: app(a.server) },
        );
        break;
      }

      case "redirect":
        state.redirect = a.status;
        push(
          a.status === 301
            ? `The service switches to 301 (permanent) redirects. Watch what happens to repeat clicks.`
            : `The service uses 302 (temporary) redirects, so every click comes back to it.`,
          { focus: "appA" },
        );
        break;

      case "worker": {
        const n = state.queue.length;
        for (const c of state.queue) state.clicks[c] = (state.clicks[c] ?? 0) + 1;
        state.queue = [];
        push(
          n
            ? `A worker reads ${n} click${n > 1 ? "s" : ""} off the queue and adds ${n > 1 ? "them" : "it"} to the totals. The report can be minutes behind; the redirect never waited for it.`
            : `The worker finds the queue empty.`,
          { hop: { from: "queue", to: "db", label: "add up clicks" } },
        );
        break;
      }
    }
  }

  return steps;
}
