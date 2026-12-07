/** "How it works" explainers: interactive simulations of what runs under the hood. */

export type Concept = {
  slug: string;
  name: string;
  /** Short topic label, e.g. "JavaScript". */
  topic: string;
  summary: string;
  facts: string[];
};

export const concepts: Concept[] = [
  {
    slug: "javascript-event-loop",
    name: "JavaScript event loop",
    topic: "JavaScript",
    summary:
      "Watch the call stack, Web APIs, microtask queue, task queue and rendering work together as your code runs. Build your own program from blocks.",
    facts: ["call stack", "Web APIs", "microtasks", "tasks", "rAF"],
  },
];

export const getConcept = (slug: string) => concepts.find((c) => c.slug === slug);

export const HOW_IT_WORKS_PATH = "/learn/how-it-works";

/** Explanation shown under the event loop playground. Plain text, one paragraph per entry. */
export const eventLoop = {
  intro: [
    "JavaScript runs on a single thread: it can do one thing at a time. Yet a page can wait for a timer, download data and react to clicks all at once. The trick is that the waiting isn't done by JavaScript. The browser does it, and the event loop decides when your callbacks get their turn.",
    "The event loop is a simple rule the browser repeats forever: take one task and run it to completion, then run every microtask, then paint the screen if a frame is due. Everything below follows from that rule.",
  ],
  parts: [
    {
      name: "Call stack",
      text: "Where code actually runs. Calling a function pushes a frame; returning pops it. While anything is on the stack, nothing else can run: no callbacks, no clicks, no painting.",
    },
    {
      name: "Web APIs",
      text: "Features the browser provides outside the JavaScript engine: timers (setTimeout), networking (fetch), DOM events. They run in parallel and, when finished, queue a callback instead of interrupting your code.",
    },
    {
      name: "Task queue",
      text: "Also called the callback or macrotask queue. Timer callbacks, network results and event handlers wait here. The event loop takes only one task per turn, the oldest first.",
    },
    {
      name: "Microtask queue",
      text: "Promise .then/.catch/.finally callbacks, code after await, and queueMicrotask. After every task the event loop drains this queue completely, including microtasks added while draining.",
    },
    {
      name: "Animation frames and rendering",
      text: "About every 16ms (60fps) the browser may update the screen. Just before it paints, it runs requestAnimationFrame callbacks, then recalculates styles, lays out the page and paints.",
    },
  ],
  rules: [
    "Synchronous code always finishes first. A callback can never interrupt a running function.",
    "All microtasks run before the next task. That's why a promise callback beats setTimeout(..., 0).",
    "setTimeout's delay is a minimum, not a promise. The callback still waits for the stack and the microtask queue to be empty.",
    "An async function runs synchronously until its first await. Everything after the await is a microtask.",
    "The new Promise executor runs immediately. Only .then callbacks are asynchronous.",
    "A long loop blocks everything: timers, clicks and painting all wait. Split heavy work up or move it to a Web Worker.",
    "Microtasks that keep queuing microtasks can starve rendering, because the queue must empty before the browser paints.",
  ],
  faq: [
    {
      q: "Why does Promise.then run before setTimeout 0?",
      a: "A resolved promise puts its callback in the microtask queue, while setTimeout puts its callback in the task queue. After the current script finishes, the event loop empties the whole microtask queue before it takes the next task, so the promise callback always runs first.",
    },
    {
      q: "What is the difference between a task and a microtask?",
      a: "Tasks (macrotasks) come from timers, network responses and user events, and the event loop runs one per turn. Microtasks come from promises, await and queueMicrotask, and the loop runs all of them after each task, before rendering.",
    },
    {
      q: "Is setTimeout(fn, 0) instant?",
      a: "No. Zero means the callback is queued as a task as soon as possible. It still runs only after the current code, all microtasks and possibly a render. Browsers also clamp nested timers to at least 4ms.",
    },
    {
      q: "Where does requestAnimationFrame fit in?",
      a: "rAF callbacks run in the rendering step, right before the browser paints a frame, about every 16ms. They are not tasks or microtasks, so their timing relative to setTimeout depends on when the next frame is due.",
    },
    {
      q: "Does Node.js have the same event loop?",
      a: "The core idea is the same: one thread, a call stack, and microtasks drained between tasks. Node's loop has extra phases (timers, poll, check for setImmediate) and process.nextTick, which runs even before promise microtasks. There is no rendering step.",
    },
  ],
};
