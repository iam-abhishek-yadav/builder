import { firstLog, safeName, type Block } from "./blocks";

/**
 * A browser event-loop simulator. It runs a block program on a virtual clock and records a
 * snapshot after every meaningful action, so the UI can replay it step by step.
 *
 * The model follows the HTML event loop closely enough to teach it:
 *  1. Run the oldest task (the script itself is the first one).
 *  2. Drain the microtask queue, including microtasks queued while draining.
 *  3. If a frame is due and animation callbacks are waiting, run them, then style/layout/paint.
 *  4. Repeat; when every queue is empty, wait for the next Web API (timer, network, click).
 * Sync code takes no time except a blocking loop, which moves the clock while the stack is busy.
 */

export type Kind = "script" | "fn" | "log" | "timer" | "fetch" | "click" | "microtask" | "promise" | "await" | "raf" | "render";

export type Chip = { id: string; label: string; kind: Kind; hint?: string; note?: string };

export type Phase = "script" | "task" | "microtask" | "render" | "idle" | "done";

export type Area = "stack" | "webapis" | "tasks" | "microtasks" | "raf" | "console" | "loop";

export type LogLine = { text: string; time: number };

/** Something that moved between two parts of the runtime in this step. */
export type Move = { from: Area; to: Area; chip: Chip };

export type Step = {
  time: number;
  phase: Phase;
  stack: Chip[];
  webApis: Chip[];
  tasks: Chip[];
  microtasks: Chip[];
  rafs: Chip[];
  console: LogLine[];
  /** Code line key to highlight (see code.ts). */
  line: string | null;
  focus: Area;
  /** What moved in this step, if anything: drawn as "from → to" and highlighted on both ends. */
  move: Move | null;
  message: string;
};

/** Browsers aim for 60 frames a second: one frame every ~16ms. */
export const FRAME_MS = 16;
const MAX_STEPS = 900;

type Job = { chip: Chip; run: () => void };
type Pending = { chip: Chip; readyAt: number; order: number; onReady: () => void };

class Halt extends Error {}

const quote = (t: string | undefined) => (t === undefined ? undefined : `"${t}"`);

export function simulate(program: Block[]): Step[] {
  const steps: Step[] = [];
  const stack: Chip[] = [];
  const tasks: Job[] = [];
  const microtasks: Job[] = [];
  const rafs: Job[] = [];
  const pending: Pending[] = [];
  const output: LogLine[] = [];
  let now = 0;
  let phase: Phase = "script";
  let lastFrame = 0;
  let ids = 0;
  let order = 0;

  const chip = (label: string, kind: Kind, hint?: string, note?: string): Chip => ({ id: `c${ids++}`, label, kind, hint, note });

  function emit(message: string, focus: Area, line: string | null = null, from?: Area, moved?: Chip) {
    steps.push({
      time: now,
      phase,
      stack: [...stack],
      webApis: [...pending].sort((a, b) => a.readyAt - b.readyAt || a.order - b.order).map((p) => p.chip),
      tasks: tasks.map((j) => j.chip),
      microtasks: microtasks.map((j) => j.chip),
      rafs: rafs.map((j) => j.chip),
      console: [...output],
      line,
      focus,
      move: from && moved ? { from, to: focus, chip: moved } : null,
      message,
    });
    if (steps.length >= MAX_STEPS) throw new Halt();
  }

  function addPending(c: Chip, readyAt: number, onReady: () => void) {
    pending.push({ chip: c, readyAt, order: order++, onReady });
  }

  /** Moves the clock to `t`, handing every Web API that finishes on the way to its queue. */
  function advanceTo(t: number) {
    for (;;) {
      pending.sort((a, b) => a.readyAt - b.readyAt || a.order - b.order);
      const next = pending[0];
      if (!next || next.readyAt > t) break;
      pending.shift();
      now = Math.max(now, next.readyAt);
      next.onReady();
    }
    now = Math.max(now, t);
  }

  /** Runs a function body in a new stack frame. Returns false if an `await` paused it. */
  function runFunction(frame: Chip, body: Block[], opts: { line: string | null; enter: string; leave?: string; isAsync?: boolean; asyncOf?: Chip }) {
    stack.push(frame);
    emit(opts.enter, "stack", opts.line);
    const finished = runBlocks(body, opts.isAsync ? (opts.asyncOf ?? frame) : null);
    stack.pop();
    if (finished) emit(opts.leave ?? `${frame.label} returns, so its frame pops off the call stack.`, "stack", opts.line);
    return finished;
  }

  /** Queues `.then` handler `i` of a resolved promise chain as a microtask. */
  function settle(b: Block & { handlers: Block[][] }, i: number, why: string) {
    if (i >= b.handlers.length) return;
    const body = b.handlers[i];
    const c = chip(i === 0 ? ".then callback" : `.then #${i + 1} callback`, "promise", quote(firstLog(body)));
    microtasks.push({
      chip: c,
      run: () => {
        runFunction(c, body, {
          line: `${b.id}:h${i}`,
          enter: `The ${c.label} runs. Promise callbacks always run as microtasks.`,
          leave:
            i + 1 < b.handlers.length
              ? `The callback returns, which resolves the promise that .then created.`
              : `The callback returns and its frame pops off.`,
        });
        if (i + 1 < b.handlers.length) settle(b, i + 1, `That resolves the next promise in the chain, so the next .then callback joins the microtask queue.`);
      },
    });
    emit(why, "microtasks", `${b.id}:h${i}`, "stack", c);
  }

  /** Continuation of an async function after `await`. */
  function resumeJob(frame: Chip, rest: Block[], line: string): Job {
    const c = chip(`resume ${frame.label}`, "await", quote(firstLog(rest)));
    return {
      chip: c,
      run: () => {
        runFunction(chip(frame.label, "fn", c.hint), rest, {
          line,
          asyncOf: frame,
          enter: `${frame.label} resumes right after its await, with its local variables intact.`,
          leave: `${frame.label} finishes, which resolves the promise it returned.`,
          isAsync: true,
        });
      },
    };
  }

  /** Runs blocks in order. `asyncFrame` is set for the body of an async function. Returns false if paused. */
  function runBlocks(blocks: Block[], asyncFrame: Chip | null): boolean {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      switch (b.type) {
        case "log": {
          const frame = chip(`console.log("${b.text}")`, "log");
          stack.push(frame);
          output.push({ text: b.text, time: now });
          emit(`console.log runs synchronously and prints "${b.text}".`, "console", b.id, "stack", frame);
          stack.pop();
          break;
        }
        case "timeout": {
          const hint = quote(firstLog(b.body));
          const timer = chip(`timer ${b.delay}ms`, "timer", hint, `fires at ${now + b.delay}ms`);
          addPending(timer, now + b.delay, () => {
            const c = chip("setTimeout callback", "timer", hint);
            tasks.push({
              chip: c,
              run: () => {
                runFunction(c, b.body, { line: b.id, enter: `The setTimeout callback runs on an empty stack.` });
              },
            });
            emit(
              stack.length
                ? `The ${b.delay}ms timer finished at ${now}ms. Its callback joins the task queue, but the call stack is busy, so it has to wait.`
                : `The ${b.delay}ms timer finished at ${now}ms. Its callback moves to the task queue.`,
              "tasks",
              b.id,
              "webapis",
              c,
            );
          });
          stack.push(chip("setTimeout()", "fn"));
          emit(
            `setTimeout hands the callback and a ${b.delay}ms timer to the browser (Web APIs), then returns at once. JavaScript doesn't wait.${
              b.delay === 0 ? " Even 0ms means \"as a new task, later\", never \"now\"." : ""
            }`,
            "webapis",
            b.id,
            "stack",
            timer,
          );
          stack.pop();
          break;
        }
        case "microtask": {
          const c = chip("queueMicrotask callback", "microtask", quote(firstLog(b.body)));
          microtasks.push({
            chip: c,
            run: () => {
              runFunction(c, b.body, { line: b.id, enter: `The queueMicrotask callback runs.` });
            },
          });
          emit(`queueMicrotask puts the callback straight into the microtask queue. No Web API, no delay.`, "microtasks", b.id, "stack", c);
          break;
        }
        case "promise": {
          if (b.handlers.length === 0) {
            emit(`Promise.resolve() creates an already-fulfilled promise. With no .then, nothing is queued.`, "stack", b.id);
            break;
          }
          settle(
            b,
            0,
            `Promise.resolve() is already fulfilled, so its .then callback goes straight to the microtask queue. It runs once the stack is empty, before any task.`,
          );
          break;
        }
        case "newPromise": {
          const c = chip("Promise executor", "fn", quote(firstLog(b.executor)));
          runFunction(c, b.executor, {
            line: b.id,
            enter: `new Promise runs its executor immediately and synchronously. Only the .then callbacks are async.`,
            leave: `The executor returns.`,
          });
          if (b.handlers.length) settle(b, 0, `resolve() fulfils the promise, so its .then callback joins the microtask queue.`);
          else emit(`resolve() fulfils the promise. No .then is attached, so nothing is queued.`, "stack", `${b.id}:resolve`);
          break;
        }
        case "fetch": {
          const hint = quote(firstLog(b.handlers[0] ?? []));
          const req = chip(`fetch ${b.url}`, "fetch", hint, `responds at ${now + b.latency}ms`);
          addPending(req, now + b.latency, () => {
            const c = chip("fetch response", "fetch", hint);
            tasks.push({
              chip: c,
              run: () => {
                stack.push(c);
                if (b.handlers.length) settle(b, 0, `The network task resolves the fetch promise, so the .then callback joins the microtask queue.`);
                else emit(`The network task resolves the fetch promise. No .then is attached.`, "stack", b.id);
                stack.pop();
              },
            });
            emit(`The response arrived at ${now}ms. The network queues a task to resolve the fetch promise.`, "tasks", b.id, "webapis", c);
          });
          stack.push(chip("fetch()", "fn"));
          emit(`fetch starts the request in the browser's network stack (Web APIs) and returns a pending promise at once.`, "webapis", b.id, "stack", req);
          stack.pop();
          break;
        }
        case "raf": {
          const c = chip("rAF callback", "raf", quote(firstLog(b.body)));
          rafs.push({
            chip: c,
            run: () => {
              runFunction(c, b.body, { line: b.id, enter: `The animation-frame callback runs just before the browser paints.` });
            },
          });
          emit(`requestAnimationFrame saves the callback for the next frame. It runs right before the browser paints, not as a normal task.`, "raf", b.id, "stack", c);
          break;
        }
        case "click": {
          const hint = quote(firstLog(b.body));
          const at = Math.max(b.at, now);
          const listener = chip("click listener", "click", hint, `user clicks at ${at}ms`);
          addPending(listener, at, () => {
            const c = chip("click handler", "click", hint);
            tasks.push({
              chip: c,
              run: () => {
                runFunction(c, b.body, { line: b.id, enter: `The click handler runs.` });
              },
            });
            emit(
              stack.length
                ? `The user clicked at ${now}ms. The click handler joins the task queue, but the stack is busy, so the page feels frozen.`
                : `The user clicked at ${now}ms. The browser queues the click handler as a task.`,
              "tasks",
              b.id,
              "webapis",
              c,
            );
          });
          emit(`addEventListener registers the handler with the browser. Nothing runs until the click actually happens.`, "webapis", b.id, "stack", listener);
          break;
        }
        case "busy": {
          stack.push(chip(`while loop (${b.ms}ms)`, "fn"));
          emit(`A blocking loop starts. For ${b.ms}ms the call stack is never empty, so nothing else can run, not even rendering.`, "stack", b.id);
          advanceTo(now + b.ms);
          emit(`The loop ends at ${now}ms. Anything that became ready meanwhile is still waiting in its queue.`, "stack", b.id);
          stack.pop();
          break;
        }
        case "call":
        case "async": {
          const name = safeName(b.name);
          const isAsync = b.type === "async";
          const c = chip(`${name}()`, "fn", quote(firstLog(b.body)));
          const finished = runFunction(c, b.body, {
            line: `${b.id}:call`,
            enter: isAsync
              ? `Calling the async function ${name}() pushes a frame. Its body runs synchronously until the first await.`
              : `Calling ${name}() pushes a new frame onto the call stack.`,
            leave: isAsync ? `${name}() finishes without pausing and returns a resolved promise.` : undefined,
            isAsync,
          });
          if (!finished) emit(`${name}() is paused, so its frame pops off and it returns a pending promise. The caller carries on.`, "stack", `${b.id}:call`);
          break;
        }
        case "await": {
          if (!asyncFrame) {
            emit(`await only works inside an async function, so this one is skipped.`, "stack", b.id);
            break;
          }
          const rest = blocks.slice(i + 1);
          const frame = asyncFrame;
          if (b.on === "value") {
            const job = resumeJob(frame, rest, b.id);
            microtasks.push(job);
            emit(
              `await pauses ${frame.label}. The value is already settled, so resuming it is queued as a microtask right away.`,
              "microtasks",
              b.id,
              "stack",
              job.chip,
            );
          } else {
            const isTimer = b.on === "timeout";
            const c = chip(isTimer ? `sleep timer ${b.ms}ms` : "fetch /api/data", isTimer ? "timer" : "fetch", undefined, `${isTimer ? "fires" : "responds"} at ${now + b.ms}ms`);
            addPending(c, now + b.ms, () => {
              const t = chip(isTimer ? "sleep timer callback" : "fetch response", isTimer ? "timer" : "fetch");
              tasks.push({
                chip: t,
                run: () => {
                  stack.push(t);
                  const job = resumeJob(frame, rest, b.id);
                  microtasks.push(job);
                  emit(`This task resolves the awaited promise, so resuming ${frame.label} is queued as a microtask.`, "microtasks", b.id, "stack", job.chip);
                  stack.pop();
                },
              });
              emit(`The awaited ${isTimer ? "timer" : "request"} finished at ${now}ms and queues a task to resolve its promise.`, "tasks", b.id, "webapis", t);
            });
            emit(
              `await pauses ${frame.label} until the ${isTimer ? "timer" : "request"} in Web APIs settles. The thread is free meanwhile.`,
              "webapis",
              b.id,
              "stack",
              c,
            );
          }
          return false;
        }
      }
    }
    return true;
  }

  function drainMicrotasks() {
    while (microtasks.length) {
      const job = microtasks.shift()!;
      phase = "microtask";
      emit(`The stack is empty, so the event loop runs the next microtask. It keeps going until the microtask queue is empty.`, "stack", null, "microtasks", job.chip);
      job.run();
    }
  }

  const frameDue = () => lastFrame + FRAME_MS;

  function render() {
    phase = "render";
    lastFrame = Math.floor(now / FRAME_MS) * FRAME_MS;
    emit(`A frame is due at ${now}ms. Before painting, the browser runs every waiting animation-frame callback.`, "raf");
    const batch = rafs.splice(0);
    for (const job of batch) {
      emit(`The event loop moves the next animation-frame callback onto the stack.`, "stack", null, "raf", job.chip);
      job.run();
      drainMicrotasks();
      phase = "render";
    }
    emit(`The browser recalculates styles, does layout and paints the frame. Then the loop goes round again.`, "loop");
  }

  try {
    // The script is the first task.
    const script = chip("script", "script");
    stack.push(script);
    emit(`The browser runs the script as the first task. Its global code goes on the call stack.`, "stack");
    const ok = runBlocks(program, null);
    stack.pop();
    if (ok) emit(`The script reaches its last line and its frame pops off. Only now can the event loop look at the queues.`, "stack");

    for (;;) {
      drainMicrotasks();
      if (rafs.length && now >= frameDue()) {
        render();
        continue;
      }
      if (tasks.length) {
        const job = tasks.shift()!;
        phase = "task";
        emit(`Microtasks are done, so the event loop takes the oldest task from the task queue. Only one task per loop turn.`, "stack", null, "tasks", job.chip);
        job.run();
        continue;
      }
      const nextWeb = pending.length ? Math.min(...pending.map((p) => p.readyAt)) : Infinity;
      const nextFrame = rafs.length ? frameDue() : Infinity;
      const next = Math.min(nextWeb, nextFrame);
      if (next === Infinity) break;
      phase = "idle";
      if (next > now) {
        emit(`Every queue is empty. The event loop sleeps until ${next}ms, when the next ${next === nextFrame && next < nextWeb ? "frame" : "Web API"} is ready.`, "loop");
      }
      advanceTo(next);
    }
    phase = "done";
    emit(
      output.length
        ? `All queues are empty and nothing is pending, so the program is done. Output: ${output.map((l) => l.text).join(", ")}.`
        : `All queues are empty and nothing is pending, so the program is done.`,
      "console",
    );
  } catch (e) {
    if (!(e instanceof Halt)) throw e;
    phase = "done";
    steps[steps.length - 1] = { ...steps[steps.length - 1], phase, message: "Stopped here: the program is too long to animate. Remove a few blocks." };
  }
  return steps;
}
