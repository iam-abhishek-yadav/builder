import type { Scenario } from "./engine";

/** Ready-made scenarios, one per idea in the article. */
export type ShortenerPreset = { id: string; name: string; teaches: string; scenario: Scenario };

const talk = "https://example.com/talks/2026/system-design?ref=slides";
const docs = "https://docs.example.com/guides/caching";

export const shortenerPresets: ShortenerPreset[] = [
  {
    id: "create",
    name: "Create a link",
    teaches: "Take a number from a block, mix it, write it in base62, store the row, copy it to Redis, then answer.",
    scenario: { redirect: 302, actions: [{ type: "create", url: talk }] },
  },
  {
    id: "open",
    name: "Open it (cache hit)",
    teaches: "Most opens are answered from Redis. The click goes on a queue, and the redirect doesn't wait for it.",
    scenario: {
      redirect: 302,
      actions: [{ type: "create", url: talk }, { type: "open", link: 0 }, { type: "open", link: 0 }, { type: "worker" }],
    },
  },
  {
    id: "miss",
    name: "Cache miss",
    teaches: "When Redis has forgotten a link, Postgres answers by primary key, and Redis is filled again for the next open.",
    scenario: {
      redirect: 302,
      actions: [{ type: "create", url: talk }, { type: "evict", link: 0 }, { type: "open", link: 0 }, { type: "open", link: 0 }],
    },
  },
  {
    id: "redirects",
    name: "301 vs 302",
    teaches: "A 301 is remembered by the browser, so repeat clicks skip the service: no click count, and no way to change or expire the link.",
    scenario: {
      redirect: 301,
      actions: [{ type: "redirect", status: 301 }, { type: "create", url: talk }, { type: "open", link: 0 }, { type: "open", link: 0 }, { type: "open", link: 0 }, { type: "worker" }],
    },
  },
  {
    id: "two-servers",
    name: "Two servers, one counter",
    teaches: "Each server takes its own block from one Redis counter, so codes never overlap. A crash only leaves a gap.",
    scenario: {
      redirect: 302,
      actions: [
        { type: "create", url: talk, server: "A" },
        { type: "create", url: docs, server: "B" },
        { type: "create", url: "https://example.com/blog/hello", server: "A" },
        { type: "crash", server: "A" },
        { type: "create", url: "https://example.com/pricing", server: "A" },
      ],
    },
  },
  {
    id: "errors",
    name: "404, 410 and a chosen name",
    teaches: "An unknown code is 404, an expired one is 410 Gone, and a taken custom name is 409.",
    scenario: {
      redirect: 302,
      actions: [
        { type: "open", code: "zzzzzz" },
        { type: "create", url: docs, alias: "caching-guide", expiresInMin: 30 },
        { type: "create", url: talk, alias: "caching-guide" },
        { type: "wait", minutes: 60 },
        { type: "open", link: 0 },
      ],
    },
  },
];

export const defaultShortenerPreset = shortenerPresets[0];
