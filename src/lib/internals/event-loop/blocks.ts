/**
 * The building blocks of an event-loop program. A program is a list of blocks; callbacks hold
 * nested lists. Each block maps to one or more lines of generated JavaScript (see code.ts).
 */

export type AwaitTarget = "value" | "timeout" | "fetch";

export type Block =
  | { id: string; type: "log"; text: string }
  | { id: string; type: "timeout"; delay: number; body: Block[] }
  | { id: string; type: "microtask"; body: Block[] }
  | { id: string; type: "promise"; handlers: Block[][] }
  | { id: string; type: "newPromise"; executor: Block[]; handlers: Block[][] }
  | { id: string; type: "fetch"; url: string; latency: number; handlers: Block[][] }
  | { id: string; type: "raf"; body: Block[] }
  | { id: string; type: "click"; at: number; body: Block[] }
  | { id: string; type: "busy"; ms: number }
  | { id: string; type: "call"; name: string; body: Block[] }
  | { id: string; type: "async"; name: string; body: Block[] }
  | { id: string; type: "await"; on: AwaitTarget; ms: number };

export type BlockType = Block["type"];

/** Limits that keep programs readable and the step list short. */
export const LIMITS = {
  blocks: 40,
  depth: 4,
  handlers: 4,
  text: 24,
  delay: 5000,
  busy: 2000,
} as const;

/** What the "Add block" menu offers, in order, with a short label. */
export const blockCatalog: { type: BlockType; label: string; group: string; container: boolean }[] = [
  { type: "log", label: "console.log", group: "Synchronous", container: false },
  { type: "call", label: "function call", group: "Synchronous", container: true },
  { type: "busy", label: "blocking loop", group: "Synchronous", container: false },
  { type: "timeout", label: "setTimeout", group: "Web APIs (tasks)", container: true },
  { type: "fetch", label: "fetch().then", group: "Web APIs (tasks)", container: true },
  { type: "click", label: "click listener", group: "Web APIs (tasks)", container: true },
  { type: "promise", label: "Promise.resolve().then", group: "Microtasks", container: true },
  { type: "newPromise", label: "new Promise().then", group: "Microtasks", container: true },
  { type: "microtask", label: "queueMicrotask", group: "Microtasks", container: true },
  { type: "async", label: "async function", group: "Microtasks", container: true },
  { type: "await", label: "await", group: "Microtasks", container: false },
  { type: "raf", label: "requestAnimationFrame", group: "Rendering", container: true },
];

let seq = 0;
export const newId = () => `b${Date.now().toString(36)}${(seq++).toString(36)}`;

export function newBlock(type: BlockType): Block {
  const id = newId();
  switch (type) {
    case "log":
      return { id, type, text: "hi" };
    case "timeout":
      return { id, type, delay: 0, body: [] };
    case "microtask":
      return { id, type, body: [] };
    case "promise":
      return { id, type, handlers: [[]] };
    case "newPromise":
      return { id, type, executor: [], handlers: [[]] };
    case "fetch":
      return { id, type, url: "/api/data", latency: 100, handlers: [[]] };
    case "raf":
      return { id, type, body: [] };
    case "click":
      return { id, type, at: 50, body: [] };
    case "busy":
      return { id, type, ms: 200 };
    case "call":
      return { id, type, name: "work", body: [] };
    case "async":
      return { id, type, name: "load", body: [] };
    case "await":
      return { id, type, on: "value", ms: 100 };
  }
}

/** Every nested block list of a block, in source order. */
export function childLists(b: Block): Block[][] {
  switch (b.type) {
    case "timeout":
    case "microtask":
    case "raf":
    case "click":
    case "call":
    case "async":
      return [b.body];
    case "promise":
    case "fetch":
      return b.handlers;
    case "newPromise":
      return [b.executor, ...b.handlers];
    default:
      return [];
  }
}

export function countBlocks(blocks: Block[]): number {
  return blocks.reduce((n, b) => n + 1 + childLists(b).reduce((m, l) => m + countBlocks(l), 0), 0);
}

/** First console.log text inside a list (depth first), used to label queue items. */
export function firstLog(blocks: Block[]): string | undefined {
  for (const b of blocks) {
    if (b.type === "log") return b.text;
    for (const list of childLists(b)) {
      const t = firstLog(list);
      if (t !== undefined) return t;
    }
  }
  return undefined;
}

/** Whether any block in the program awaits a timer (the generated code then needs a sleep helper). */
export function usesSleep(blocks: Block[]): boolean {
  return blocks.some((b) => (b.type === "await" && b.on === "timeout") || childLists(b).some(usesSleep));
}

export const safeName = (name: string) => (/^[A-Za-z_$][\w$]{0,15}$/.test(name) ? name : "fn");
export const clampInt = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(v) ? v : lo)));
