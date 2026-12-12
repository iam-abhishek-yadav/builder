"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Code2, Hourglass, Pencil, RefreshCw } from "lucide-react";
import { PlaybackControls, SpeedSlider, usePlayback } from "@/components/dsa/player";
import { BlockEditor } from "@/components/internals/block-editor";
import { PredictCard } from "@/components/predict/predict-card";
import { PredictScore, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { countBlocks, type Block } from "@/lib/internals/event-loop/blocks";
import { toCode } from "@/lib/internals/event-loop/code";
import { simulate, type Area, type Chip, type Kind, type Move, type Phase, type Step } from "@/lib/internals/event-loop/engine";
import { defaultPreset, presets } from "@/lib/internals/event-loop/presets";
import { eventLoopCheckpoints, eventLoopPuzzle } from "@/lib/predict/event-loop";
import { cn } from "@/lib/utils";

/**
 * Event loop playground: pick a preset or build a program from blocks, then step through how the
 * browser runs it across the call stack, Web APIs, the microtask, task and animation-frame
 * queues, and the console. Each step names what moved where, and highlights both ends.
 */
export function EventLoopVisualizer() {
  const [program, setProgram] = useState<Block[]>(defaultPreset.program);
  const [presetId, setPresetId] = useState<string | null>(defaultPreset.id);
  const [tab, setTab] = useState<"code" | "blocks">("code");
  const [hideOutput, setHideOutput] = useState(false);
  const [predicting, setPredicting] = useState(false);

  const steps = useMemo(() => simulate(program), [program]);
  const code = useMemo(() => toCode(program), [program]);
  const total = useMemo(() => countBlocks(program), [program]);
  const pb = usePlayback(steps.length - 1, 2);
  const step = steps[pb.at];
  const finished = pb.at >= pb.end;
  const checkpoints = useMemo(() => eventLoopCheckpoints(steps), [steps]);
  const predict = usePredictMode({ pb, checkpoints, explainerKey: "how-it-works/javascript-event-loop", enabled: predicting });
  const puzzle = predict.pending !== null ? eventLoopPuzzle(steps, predict.pending) : null;
  const role = (a: Area): Role => (step.move?.to === a ? "to" : step.move?.from === a ? "from" : !step.move && step.focus === a ? "to" : null);
  const lit = step.move?.chip.id;
  // While a prediction is open, don't point at the queue that runs next: that's the answer.
  const next = puzzle ? null : nextUp(step);

  function load(nextProgram: Block[], id: string | null) {
    setProgram(nextProgram);
    setPresetId(id);
    pb.goTo(0);
    predict.reset();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Example programs">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => load(p.program, p.id)}
            aria-pressed={presetId === p.id}
            title={p.teaches}
            className={cn(
              "rounded-full border px-3 py-1 text-sm transition-colors",
              presetId === p.id ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
            )}
          >
            {p.name}
          </button>
        ))}
        {presetId === null ? <span className="rounded-full border border-dashed px-3 py-1 text-sm text-muted-foreground">Your program</span> : null}
      </div>
      {presetId ? <p className="text-sm text-muted-foreground">{presets.find((p) => p.id === presetId)?.teaches}</p> : null}

      {/* Narration and controls sit above the diagram so the explanation and the picture are seen together. */}
      <div className="rounded-xl border bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            Step {pb.at + 1}/{pb.end + 1}
          </span>
          <MoveBanner move={step.move} phase={step.phase} />
          <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">t = {step.time}ms</span>
        </div>
        <p aria-live="polite" className="mt-2 min-h-12 text-[15px] leading-6 text-pretty">
          {step.message}
        </p>
        <PlaybackControls pb={pb} racing={false} />
        {predicting ? (
          <div className="mt-4 space-y-3 border-t pt-4">
            {puzzle ? (
              <PredictCard
                key={`${presetId}:${predict.pending}`}
                puzzle={puzzle}
                mono
                onAnswer={predict.answer}
                onContinue={pb.togglePlay}
                continueLabel="Keep playing"
              />
            ) : null}
            <PredictScore mode={predict} emptyText="This program has nothing to predict. Try another example with more output." />
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div className="w-48">
            <SpeedSlider pb={pb} />
          </div>
          <PredictToggle
            on={predicting}
            onChange={(on) => {
              setPredicting(on);
              predict.reset();
              if (on) pb.goTo(0);
            }}
          />
          {presetId ? (
            <button
              type="button"
              onClick={() => setTab("blocks")}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className="size-3.5" /> Change this example
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Program */}
        <section aria-label="Program" className="flex min-w-0 flex-col self-start overflow-hidden rounded-xl border lg:sticky lg:top-20">
          <div className="flex items-center gap-1 border-b bg-muted/40 p-1" role="tablist" aria-label="Program view">
            <TabButton active={tab === "code"} onClick={() => setTab("code")} icon={<Code2 className="size-3.5" />}>
              Code
            </TabButton>
            <TabButton active={tab === "blocks"} onClick={() => setTab("blocks")} icon={<Pencil className="size-3.5" />}>
              Build your own
            </TabButton>
            <span className="ml-auto pr-2 font-mono text-label text-muted-foreground">{total} blocks</span>
          </div>
          {tab === "code" ? (
            <CodeView lines={code} active={step.line} />
          ) : (
            <div className="max-h-[34rem] overflow-y-auto">
              <BlockEditor blocks={program} total={total} onChange={(b) => load(b, null)} />
              <div className="flex flex-wrap gap-2 border-t px-3 py-2">
                <button type="button" onClick={() => load([], null)} className="text-xs text-muted-foreground hover:text-foreground">
                  Start from empty
                </button>
                <span className="text-xs text-muted-foreground">·</span>
                <button type="button" onClick={() => setTab("code")} className="text-xs text-muted-foreground hover:text-foreground">
                  See the generated code
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Runtime, drawn as a flow: stack ⇄ Web APIs, Web APIs ↓ queues, queues ↑ stack. */}
        <section aria-label="JavaScript runtime" className="min-w-0">
          <div className="grid items-stretch gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <Panel title="Call stack" desc="Runs one thing at a time, top first" role={role("stack")} count={step.stack.length}>
              <div className="flex min-h-28 flex-col-reverse justify-end gap-1.5">
                {step.stack.length ? (
                  step.stack.map((c, i) => <ChipView key={c.id} chip={c} block lit={c.id === lit} tag={i === step.stack.length - 1 ? "running" : undefined} />)
                ) : (
                  <Empty>empty: the event loop may pick the next callback</Empty>
                )}
              </div>
            </Panel>
            <Connector
              dir="right"
              on={step.move?.from === "stack" && step.move.to === "webapis"}
              label="hands off work"
              className="hidden sm:flex"
            />
            <Panel title="Web APIs" desc="The browser waits on these in parallel" role={role("webapis")} count={step.webApis.length}>
              <div className="flex min-h-28 flex-col gap-1.5">
                {step.webApis.length ? (
                  step.webApis.map((c) => <ChipView key={c.id} chip={c} block lit={c.id === lit} />)
                ) : (
                  <Empty>nothing pending</Empty>
                )}
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-2 gap-2 py-1.5">
            <Connector
              dir="up"
              on={step.move?.to === "stack" && isQueue(step.move.from)}
              off={step.move?.from === "stack" && isQueue(step.move.to)}
              label="loop moves a callback onto the empty stack"
              offLabel="promises and rAF queue directly"
            />
            <Connector dir="down" on={step.move?.from === "webapis"} label="when done, the callback is queued" />
          </div>

          <LoopBox phase={step.phase} focus={step.focus === "loop"}>
            <Queue
              n={1}
              title="Microtask queue"
              rule="runs ALL, after every task"
              desc="Promise callbacks, code after await, queueMicrotask"
              items={step.microtasks}
              role={role("microtasks")}
              lit={lit}
              next={next === "microtasks"}
              active={step.phase === "microtask"}
            />
            <Queue
              n={2}
              title="Animation frames"
              rule="before each paint, ~16ms"
              desc="requestAnimationFrame callbacks"
              items={step.rafs}
              role={role("raf")}
              lit={lit}
              next={false}
              active={step.phase === "render"}
            />
            <Queue
              n={3}
              title="Task queue"
              rule="runs ONE per loop turn"
              desc="Timers, network responses, clicks"
              items={step.tasks}
              role={role("tasks")}
              lit={lit}
              next={next === "tasks"}
              active={step.phase === "task"}
            />
          </LoopBox>

          <div className="mt-3">
            <Panel
              title="Console"
              role={role("console")}
              count={step.console.length}
              action={
                <label className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                  <input type="checkbox" checked={hideOutput} onChange={(e) => setHideOutput(e.target.checked)} className="accent-foreground" />
                  Hide until the end (guess first)
                </label>
              }
            >
              <ol className="min-h-10 space-y-0.5 font-mono text-[12.5px]">
                {hideOutput && !finished ? (
                  <li className="text-muted-foreground">
                    {step.console.length} line{step.console.length === 1 ? "" : "s"} printed. Guess the order, then play to the end.
                  </li>
                ) : step.console.length ? (
                  step.console.map((l, i) => (
                    <li
                      key={i}
                      className={cn(
                        "flex gap-3 rounded px-1",
                        i === step.console.length - 1 && step.focus === "console" && "bg-viz-current/10",
                      )}
                    >
                      <span className="w-12 shrink-0 text-right text-muted-foreground tabular-nums">{l.time}ms</span>
                      <span>{l.text}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-muted-foreground">No output yet</li>
                )}
              </ol>
            </Panel>
          </div>
        </section>
      </div>
    </div>
  );
}

type Role = "from" | "to" | null;

const QUEUES: Area[] = ["microtasks", "tasks", "raf"];
const isQueue = (a: Area) => QUEUES.includes(a);

/** Which queue the event loop will take from next: microtasks always win over tasks. */
function nextUp(step: Step): Area | null {
  if (step.phase === "done") return null;
  if (step.microtasks.length) return "microtasks";
  if (step.tasks.length && !step.rafs.length) return "tasks";
  return null;
}

const areaName: Record<Area, string> = {
  stack: "Call stack",
  webapis: "Web APIs",
  tasks: "Task queue",
  microtasks: "Microtask queue",
  raf: "Animation frames",
  console: "Console",
  loop: "Event loop",
};

const phaseName: Record<Phase, string> = {
  script: "Running the script",
  task: "Running a task",
  microtask: "Draining microtasks",
  render: "Rendering a frame",
  idle: "Waiting for Web APIs",
  done: "Finished",
};

/** "From → chip → To" for the step's movement, or the loop's current activity when nothing moved. */
function MoveBanner({ move, phase }: { move: Move | null; phase: Phase }) {
  if (!move) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
        {phase === "idle" ? <Hourglass className="size-3" aria-hidden /> : null}
        {phaseName[phase]}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs">
      <span className="rounded-full border border-dashed border-viz-current/60 px-2.5 py-0.5">{areaName[move.from]}</span>
      <ArrowRight className="size-3.5 text-viz-current" aria-label="moves to" />
      <ChipView chip={move.chip} />
      <ArrowRight className="size-3.5 text-viz-current" aria-hidden />
      <span className="rounded-full border border-viz-current bg-viz-current/10 px-2.5 py-0.5 font-medium">{areaName[move.to]}</span>
    </span>
  );
}

function Connector({
  dir,
  on,
  off,
  label,
  offLabel,
  className,
}: {
  dir: "up" | "down" | "right";
  on: boolean;
  off?: boolean;
  label: string;
  offLabel?: string;
  className?: string;
}) {
  const active = on || off;
  const Icon = dir === "right" ? ArrowRight : off ? ArrowDown : dir === "up" ? ArrowUp : ArrowDown;
  return (
    <div
      className={cn(
        "flex items-center justify-center gap-1.5 text-center text-[11px] leading-tight transition-colors duration-200 motion-reduce:transition-none",
        dir === "right" && "w-20 flex-col",
        active ? "font-medium text-viz-current" : "text-muted-foreground/70",
        className,
      )}
    >
      <Icon className={cn("size-4 shrink-0", active && "animate-pulse motion-reduce:animate-none")} aria-hidden />
      <span>{off && offLabel ? offLabel : label}</span>
    </div>
  );
}

function TabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition-colors",
        active ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function CodeView({ lines, active }: { lines: { text: string; key: string | null }[]; active: string | null }) {
  const box = useRef<HTMLPreElement>(null);

  // Keep the highlighted line in view inside the code box (never scrolls the page).
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[data-active]");
    const parent = box.current;
    if (!el || !parent) return;
    const top = el.offsetTop - parent.offsetTop;
    if (top < parent.scrollTop || top + el.offsetHeight > parent.scrollTop + parent.clientHeight) {
      parent.scrollTo({ top: Math.max(0, top - parent.clientHeight / 3) });
    }
  }, [active]);

  if (lines.length === 0) {
    return <p className="p-6 text-sm text-muted-foreground">No code yet. Open “Build your own” and add a block.</p>;
  }
  return (
    <pre ref={box} className="relative max-h-[34rem] flex-1 overflow-auto py-2 font-mono text-[12.5px] leading-6">
      {lines.map((l, i) => {
        const on = l.key !== null && l.key === active;
        return (
          <div
            key={i}
            data-active={on || undefined}
            aria-current={on ? "step" : undefined}
            className={cn(
              "flex border-l-2 pr-4 whitespace-pre",
              on ? "border-viz-current bg-viz-current/10 text-foreground" : "border-transparent text-muted-foreground",
            )}
          >
            <span className="w-9 shrink-0 pr-3 text-right text-muted-foreground/50 select-none">{i + 1}</span>
            {l.text || " "}
          </div>
        );
      })}
    </pre>
  );
}


const kindStyle: Record<Kind, string> = {
  script: "border-zinc-400/60 bg-zinc-500/10 text-zinc-800 dark:text-zinc-200",
  fn: "border-zinc-400/60 bg-zinc-500/10 text-zinc-800 dark:text-zinc-200",
  log: "border-zinc-300 bg-background text-foreground dark:border-zinc-700",
  timer: "border-amber-500/50 bg-amber-500/15 text-amber-900 dark:text-amber-200",
  fetch: "border-sky-500/50 bg-sky-500/15 text-sky-900 dark:text-sky-200",
  click: "border-violet-500/50 bg-violet-500/15 text-violet-900 dark:text-violet-200",
  microtask: "border-emerald-500/50 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200",
  promise: "border-emerald-500/50 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200",
  await: "border-teal-500/50 bg-teal-500/15 text-teal-900 dark:text-teal-200",
  raf: "border-rose-500/50 bg-rose-500/15 text-rose-900 dark:text-rose-200",
  render: "border-rose-500/50 bg-rose-500/15 text-rose-900 dark:text-rose-200",
};

const roleClass = (role: Role) =>
  cn(
    "transition-[box-shadow,border-color] duration-200 motion-reduce:transition-none",
    role === "to" && "border-viz-current ring-2 ring-viz-current/25",
    role === "from" && "border-dashed border-viz-current/60",
  );

function Panel({
  title,
  desc,
  role,
  count,
  action,
  children,
}: {
  title: string;
  desc?: string;
  role: Role;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border p-3", roleClass(role))}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-medium">
          {title}
          {count !== undefined ? <span className="ml-1.5 font-mono text-xs text-muted-foreground">{count}</span> : null}
        </h3>
        {action}
      </div>
      {desc ? <p className="-mt-1.5 mb-2 text-xs text-muted-foreground">{desc}</p> : null}
      {children}
    </div>
  );
}

/** The event loop drawn as a box around the queues it serves, with its cycle in the header. */
function LoopBox({ phase, focus, children }: { phase: Phase; focus: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-2xl border-2 bg-muted/20 p-3", focus ? "border-viz-current/70" : "border-muted-foreground/20")}>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-sm font-semibold">Event loop</span>
        <ol className="flex flex-wrap items-center gap-1 text-label" aria-label="Each turn of the event loop">
          {loopStages.map((s, i) => {
            const on = s.phases.includes(phase);
            return (
              <li key={s.label} className="flex items-center gap-1">
                <span
                  aria-current={on ? "step" : undefined}
                  className={cn("rounded-full border px-2 py-0.5", on ? "border-foreground bg-foreground text-background" : "bg-background text-muted-foreground")}
                >
                  {s.label}
                </span>
                <span className="text-muted-foreground" aria-hidden>
                  {i < loopStages.length - 1 ? "→" : "↻"}
                </span>
              </li>
            );
          })}
        </ol>
        {phase === "idle" || phase === "done" ? (
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground">
            {phase === "idle" ? <Hourglass className="size-3" aria-hidden /> : null}
            {phaseName[phase]}
          </span>
        ) : null}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

const loopStages: { label: string; phases: Phase[] }[] = [
  { label: "1 task", phases: ["script", "task"] },
  { label: "all microtasks", phases: ["microtask"] },
  { label: "render if due", phases: ["render"] },
];

function Queue({
  n,
  title,
  rule,
  desc,
  items,
  role,
  lit,
  next,
  active,
}: {
  n: number;
  title: string;
  rule: string;
  desc: string;
  items: Chip[];
  role: Role;
  lit?: string;
  next: boolean;
  active: boolean;
}) {
  return (
    <div className={cn("rounded-xl border bg-background p-3", roleClass(role), active && !role && "border-viz-current/50")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className={cn(
            "grid size-5 place-items-center rounded-full border font-mono text-[11px]",
            active ? "border-foreground bg-foreground text-background" : "text-muted-foreground",
          )}
          aria-hidden
        >
          {n}
        </span>
        <h3 className="text-sm font-medium">
          {title}
          <span className="ml-1.5 font-mono text-xs text-muted-foreground">{items.length}</span>
        </h3>
        <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">{rule}</span>
      </div>
      <p className="mt-1 mb-2 text-xs text-muted-foreground">{desc}</p>
      <ol className="flex min-h-8 flex-wrap items-center gap-1.5" aria-label={`${title}, oldest first`}>
        {items.length ? (
          items.map((c, i) => (
            <li key={c.id} className="flex items-center gap-1.5">
              <ChipView chip={c} lit={c.id === lit} tag={i === 0 && next ? "runs next" : undefined} />
              {i < items.length - 1 ? (
                <span className="text-xs text-muted-foreground" aria-hidden>
                  ←
                </span>
              ) : null}
            </li>
          ))
        ) : (
          <Empty>empty</Empty>
        )}
      </ol>
    </div>
  );
}

function ChipView({ chip, block, lit, tag }: { chip: Chip; block?: boolean; lit?: boolean; tag?: string }) {
  return (
    <span
      className={cn(
        "animate-in fade-in-0 zoom-in-95 inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-xs duration-200 motion-reduce:animate-none",
        block && "flex w-full justify-between",
        kindStyle[chip.kind],
        lit && "shadow-[0_0_0_2px_var(--color-viz-current)]",
      )}
    >
      <span className="truncate">
        {chip.label}
        {chip.hint ? <span className="opacity-70"> {chip.hint}</span> : null}
      </span>
      {chip.note ? <span className="shrink-0 text-[10.5px] opacity-70">{chip.note}</span> : null}
      {tag ? <span className="shrink-0 rounded bg-foreground px-1 font-sans text-label text-background">{tag}</span> : null}
    </span>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <span className="text-xs text-muted-foreground/70 italic">{children}</span>;
}
