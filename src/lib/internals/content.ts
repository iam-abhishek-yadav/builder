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
  {
    slug: "kafka",
    name: "Kafka: partitions, offsets and consumer groups",
    topic: "Distributed systems",
    summary:
      "Watch records land in partitions by key, consumer groups split the work, rebalances hand partitions over, and a crash before a commit replay records.",
    facts: ["partitions", "offsets", "consumer groups", "rebalance", "at-least-once"],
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

/** Explanation shown under the Kafka playground. Plain text, one paragraph per entry. */
export const kafka = {
  intro: [
    "Kafka is a log, not a queue. A producer appends records to the end of a topic, and the records stay there whether anyone reads them or not, until a retention limit (time or size) removes old ones. Reading a record does not delete it. Each reader just remembers how far it has got.",
    "That one idea explains most of Kafka's behavior. Many services can read the same stream at their own pace, a slow reader does not block a fast one, and a reader that crashes can go back and read again from where it last saved its place.",
  ],
  parts: [
    {
      name: "Topic and partitions",
      text: "A topic is a named stream, like \"orders\". It is split into partitions so it can be spread across machines and read in parallel. Each partition is its own append-only log. Order is guaranteed inside a partition, never across partitions.",
    },
    {
      name: "Offsets",
      text: "Every record gets an offset: its position in its partition, starting at 0. Offsets never change and are never reused. A reader's progress is just one offset per partition.",
    },
    {
      name: "Keys and the partitioner",
      text: "A producer can attach a key, such as a user id. The partition is hash(key) % number of partitions, so every record with the same key lands in the same partition and stays in order. Records with no key can go anywhere.",
    },
    {
      name: "Consumer groups",
      text: "Consumers that share a group id split a topic between them. Each partition is assigned to exactly one consumer in the group, so the group processes each record once. Different groups are independent: each one gets every record and keeps its own offsets.",
    },
    {
      name: "Committed offsets",
      text: "A consumer saves its progress by committing an offset for each partition it owns. Kafka stores these in an internal topic. When a partition changes owner, the new owner starts reading from the group's last committed offset.",
    },
    {
      name: "Brokers and replicas",
      text: "Partitions live on servers called brokers. Each partition has one leader that takes reads and writes, and followers on other brokers that copy it. If the leader's broker dies, an up-to-date follower takes over. (Not drawn in the simulation above.)",
    },
  ],
  rules: [
    "Order is per partition. If two events must stay in order, give them the same key.",
    "A partition is read by at most one consumer in a group. More consumers than partitions leaves the extra consumers idle.",
    "The number of partitions caps a group's parallelism, and adding partitions later changes which partition a key maps to.",
    "Process, then commit: a crash in between replays records (at-least-once). Commit, then process: a crash in between skips records (at-most-once).",
    "With at-least-once delivery your handler will see some records twice, so make it idempotent: a unique id, an upsert, or a processed-ids table.",
    "Reading does not delete. Records leave when retention runs out, not when they are consumed.",
    "A rebalance pauses the group's reading. Frequent joins, crashes and slow handlers that miss heartbeats all cause rebalances.",
  ],
  faq: [
    {
      q: "Is Kafka a message queue?",
      a: "Not exactly. In a classic queue, a message is removed once one consumer takes it. Kafka keeps records in a log for a retention period, and each consumer group tracks its own position. Within one group, it behaves like a queue (each record is handled once). Across groups, it behaves like publish/subscribe (every group gets every record).",
    },
    {
      q: "Why does Kafka only guarantee order within a partition?",
      a: "Each partition is an independent log, often on a different broker, read by a different consumer. Keeping a global order would force everything through one log and one reader, which removes the parallelism. Use a key so that the records that must stay in order share a partition.",
    },
    {
      q: "How many partitions should a topic have?",
      a: "Enough for the most consumers you will want reading in parallel, plus headroom, because a group can't have more active consumers than partitions. Adding partitions later is possible but remaps keys, so records for one key can end up split across two partitions. Too many partitions costs memory, open files and slower recovery on brokers.",
    },
    {
      q: "What happens when a consumer crashes?",
      a: "Its heartbeats stop, the group coordinator removes it, and the group rebalances: its partitions are given to the remaining consumers. They start from the last committed offset, so anything the crashed consumer processed but did not commit is read again.",
    },
    {
      q: "What is the difference between at-least-once and exactly-once?",
      a: "At-least-once means no record is lost, but some may be processed twice after a failure. That is the default when you process and then commit. Exactly-once in Kafka uses an idempotent producer plus transactions, so that consuming, producing the results and committing the offset happen together. It covers pipelines that read from and write to Kafka. Side effects in outside systems, such as sending an email, still need idempotent handling.",
    },
    {
      q: "What is a rebalance, and why does it pause consumers?",
      a: "A rebalance reassigns partitions when the group changes: a consumer joins, leaves, crashes, or the topic gets new partitions. With the classic (eager) protocol every consumer gives up its partitions and waits for the new plan, so reading pauses. Newer cooperative rebalancing only moves the partitions that have to change, which shortens the pause.",
    },
  ],
};
