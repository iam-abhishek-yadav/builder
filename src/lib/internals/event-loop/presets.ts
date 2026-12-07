import type { Block } from "./blocks";

/**
 * Ready-made programs. Ids are fixed so the first render matches on server and client; blocks
 * added in the editor get fresh ids.
 */
export type Preset = { id: string; name: string; teaches: string; program: Block[] };

const log = (id: string, text: string): Block => ({ id, type: "log", text });

export const presets: Preset[] = [
  {
    id: "classic",
    name: "The classic",
    teaches: "Sync code first, then microtasks, then tasks.",
    program: [
      log("c1", "A"),
      { id: "c2", type: "timeout", delay: 0, body: [log("c3", "B")] },
      { id: "c4", type: "promise", handlers: [[log("c5", "C")]] },
      log("c6", "D"),
    ],
  },
  {
    id: "async-await",
    name: "async / await",
    teaches: "An async function runs synchronously until its first await.",
    program: [
      log("a1", "1"),
      {
        id: "a2",
        type: "async",
        name: "load",
        body: [log("a3", "2"), { id: "a4", type: "await", on: "value", ms: 0 }, log("a5", "4")],
      },
      log("a6", "3"),
      { id: "a7", type: "timeout", delay: 0, body: [log("a8", "5")] },
    ],
  },
  {
    id: "nested",
    name: "Nested queues",
    teaches: "Microtasks queued by a microtask still run before the next task.",
    program: [
      {
        id: "n1",
        type: "timeout",
        delay: 0,
        body: [log("n2", "timeout 1"), { id: "n3", type: "promise", handlers: [[log("n4", "micro in timeout")]] }],
      },
      { id: "n5", type: "timeout", delay: 0, body: [log("n6", "timeout 2")] },
      {
        id: "n7",
        type: "promise",
        handlers: [[log("n8", "then 1"), { id: "n9", type: "microtask", body: [log("n10", "nested micro")] }], [log("n11", "then 2")]],
      },
    ],
  },
  {
    id: "executor",
    name: "new Promise",
    teaches: "The executor runs right away; only .then is async.",
    program: [
      log("e1", "start"),
      { id: "e2", type: "newPromise", executor: [log("e3", "executor")], handlers: [[log("e4", "then")]] },
      log("e5", "end"),
    ],
  },
  {
    id: "network",
    name: "fetch vs timers",
    teaches: "Web APIs finish in time order, then wait in the queue.",
    program: [
      { id: "f1", type: "fetch", url: "/api/user", latency: 120, handlers: [[log("f2", "user loaded")]] },
      { id: "f3", type: "timeout", delay: 50, body: [log("f4", "50ms timer")] },
      { id: "f5", type: "timeout", delay: 0, body: [log("f6", "0ms timer")] },
      log("f7", "sync"),
    ],
  },
  {
    id: "blocking",
    name: "Blocking the thread",
    teaches: "A long loop delays timers, clicks and paint.",
    program: [
      { id: "k1", type: "timeout", delay: 0, body: [log("k2", "timeout")] },
      { id: "k3", type: "click", at: 30, body: [log("k4", "clicked")] },
      { id: "k5", type: "raf", body: [log("k6", "frame")] },
      { id: "k7", type: "busy", ms: 200 },
      log("k8", "loop done"),
    ],
  },
  {
    id: "frames",
    name: "requestAnimationFrame",
    teaches: "rAF runs before paint, on its own schedule.",
    program: [
      { id: "r1", type: "raf", body: [log("r2", "frame"), { id: "r3", type: "promise", handlers: [[log("r4", "micro in frame")]] }] },
      { id: "r5", type: "timeout", delay: 0, body: [log("r6", "timeout")] },
      { id: "r7", type: "promise", handlers: [[log("r8", "micro")]] },
      log("r9", "sync"),
    ],
  },
  {
    id: "interview",
    name: "Interview puzzle",
    teaches: "Everything together: predict the order, then step through.",
    program: [
      log("i1", "script start"),
      { id: "i2", type: "timeout", delay: 0, body: [log("i3", "setTimeout")] },
      {
        id: "i4",
        type: "async",
        name: "async1",
        body: [log("i5", "async1 start"), { id: "i6", type: "await", on: "value", ms: 0 }, log("i7", "async1 end")],
      },
      { id: "i8", type: "newPromise", executor: [log("i9", "promise1")], handlers: [[log("i10", "promise2")]] },
      log("i11", "script end"),
    ],
  },
];

export const defaultPreset = presets[0];
