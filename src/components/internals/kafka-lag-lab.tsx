"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Minus, Pause, Play, Plus, RotateCcw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  arrivals,
  consumerIds,
  initialLag,
  LAG_PARTITIONS,
  lagVerdict,
  perConsumer,
  stepLag,
  type LagSettings,
  type LagState,
} from "@/lib/internals/kafka/lag";
import { cn } from "@/lib/utils";

/**
 * Consumer lag lab: one group reading a 6-partition topic in real time. The reader sets how fast
 * records arrive, how many consumers read and how slow the handler is, and watches lag per
 * partition and in total. Runs only while on screen; with reduced motion it waits for Play.
 */

const TICK_S = 0.1;
const SAMPLE_EVERY = 5; // ticks: one chart point every half second
const WINDOW = 120; // points: the last 60 seconds
const BURST = 300;
const DEFAULTS: LagSettings = {
  rate: 12,
  consumers: 2,
  handlerMs: 200,
  hotKey: false,
};

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;
function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const total = (s: LagState) => s.lag.reduce((a, b) => a + b, 0);

export function KafkaLagLab() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [sim, setSim] = useState(() => ({
    state: initialLag(DEFAULTS.consumers),
    history: [0],
    ticks: 0,
  }));
  const [choice, setChoice] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => true,
  );
  const playing = choice ?? !reducedMotion;
  const [onScreen, setOnScreen] = useState(false);
  const burst = useRef(0);
  const root = useRef<HTMLElement>(null);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setOnScreen(e.isIntersecting),
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !onScreen) return;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const b = burst.current;
      burst.current = 0;
      setSim((s) => {
        const state = stepLag(s.state, settingsRef.current, TICK_S, b);
        const ticks = s.ticks + 1;
        const history =
          ticks % SAMPLE_EVERY
            ? s.history
            : [...s.history, total(state)].slice(-WINDOW);
        return { state, history, ticks };
      });
    }, TICK_S * 1000);
    return () => clearInterval(id);
  }, [playing, onScreen]);

  const set = <K extends keyof LagSettings>(k: K, v: LagSettings[K]) =>
    setSettings((s) => ({ ...s, [k]: v }));
  const reset = () => {
    setSettings(DEFAULTS);
    setSim({ state: initialLag(DEFAULTS.consumers), history: [0], ticks: 0 });
  };

  const { state, history } = sim;
  const verdict = lagVerdict(state, settings);
  const cap = perConsumer(settings.handlerMs);
  const reading = Math.min(settings.consumers, LAG_PARTITIONS) * cap;
  const lagNow = Math.round(total(state));

  return (
    <section
      ref={root}
      aria-labelledby="lag-lab-title"
      className="grid gap-6 lg:grid-cols-12 lg:grid-rows-[auto_1fr]"
    >
      <div className="min-w-0 space-y-2 lg:col-span-4 lg:row-start-1">
        <h2 id="lag-lab-title" className="text-subheading">
          Consumer lag, live
        </h2>
        <p className="text-sm leading-6 text-pretty text-muted-foreground">
          Lag is how many records are written but not yet handled by a group.
          One group reads a topic with {LAG_PARTITIONS} partitions. Change the
          traffic and the group, and watch the backlog grow or drain.
        </p>
      </div>

      <figure className="min-w-0 self-start rounded-lg border lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1">
        <dl className="grid grid-cols-3 border-b">
          <Stat
            label="Total lag"
            value={lagNow.toLocaleString("en-IN")}
            unit="records"
          />
          <Stat
            label="Arriving"
            value={String(settings.rate)}
            unit="per second"
          />
          <Stat
            label="Group can read"
            value={
              reading >= 10 ? String(Math.round(reading)) : reading.toFixed(1)
            }
            unit="per second, at most"
          />
        </dl>

        <p
          className={cn(
            "flex min-h-24 items-start gap-2 border-b px-4 py-3 text-sm leading-6 text-pretty sm:min-h-18",
            verdict.tone === "behind"
              ? "bg-error-subtle"
              : verdict.tone === "paused"
                ? "bg-warning-subtle"
                : verdict.tone === "ok"
                  ? "bg-success-subtle"
                  : "",
          )}
        >
          <span
            className={cn(
              "shrink-0 font-medium",
              verdict.tone === "behind"
                ? "text-error"
                : verdict.tone === "paused"
                  ? "text-warning"
                  : verdict.tone === "ok"
                    ? "text-success"
                    : "",
            )}
          >
            {verdict.tone === "behind"
              ? "Behind"
              : verdict.tone === "paused"
                ? "Paused"
                : verdict.tone === "ok"
                  ? "OK"
                  : "Draining"}
          </span>
          <span>{verdict.text}</span>
        </p>
        <span className="sr-only" aria-live="polite">
          {verdict.tone === "behind"
            ? "Lag is growing."
            : verdict.tone === "paused"
              ? "Rebalancing."
              : verdict.tone === "ok"
                ? "Lag is near zero."
                : "Lag is falling."}
        </span>

        <div className="p-4">
          <LagChart history={history} />
        </div>

        <div className="border-t p-4">
          <PartitionBars state={state} settings={settings} />
        </div>
      </figure>

      <div className="min-w-0 space-y-5 lg:col-span-4 lg:row-start-2">
        <Range
          label="Records written per second"
          value={settings.rate}
          min={2}
          max={40}
          step={1}
          shown={`${settings.rate}/s`}
          onChange={(v) => set("rate", v)}
        />
        <Range
          label="Handler time per record"
          value={settings.handlerMs}
          min={50}
          max={500}
          step={25}
          shown={`${settings.handlerMs} ms · ${Number.isInteger(cap) ? cap : cap.toFixed(1)}/s each`}
          onChange={(v) => set("handlerMs", v)}
        />
        <Stepper
          value={settings.consumers}
          onChange={(v) => set("consumers", v)}
        />
        <label className="flex min-h-10 items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={settings.hotKey}
            onChange={(e) => set("hotKey", e.target.checked)}
            className="size-4 accent-foreground"
          />
          One hot key: half of all records land on partition 0
        </label>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => setChoice(!playing)}
            className="h-10 sm:h-8"
          >
            {playing ? <Pause /> : <Play />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            variant="outline"
            onClick={() => (burst.current += BURST)}
            className="h-10 sm:h-8"
            disabled={!playing}
          >
            <Zap /> Send {BURST} at once
          </Button>
          <Button variant="ghost" onClick={reset} className="h-10 sm:h-8">
            <RotateCcw /> Reset
          </Button>
        </div>

        <div className="border-t pt-4 text-sm">
          <p className="font-medium">Try this</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 leading-6 text-pretty text-muted-foreground">
            <li>
              Add a consumer at a time until lag starts falling. Each change
              causes a short rebalance.
            </li>
            <li>
              Go to 8 consumers: the last 2 get no partition and change nothing.
            </li>
            <li>
              Turn on the hot key. Partition 0 falls behind however many
              consumers you add.
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ---------- Controls ---------- */

function Range({
  label,
  value,
  min,
  max,
  step,
  shown,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  shown: string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="flex justify-between gap-3 text-sm font-medium"
      >
        {label}{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          {shown}
        </span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-8 w-full accent-foreground"
      />
    </div>
  );
}

function Stepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium" id="lag-consumers">
        Consumers in the group
      </span>
      <div
        className="flex items-center gap-1"
        role="group"
        aria-labelledby="lag-consumers"
      >
        <Button
          variant="outline"
          size="icon"
          className="size-10 sm:size-8"
          onClick={() => onChange(value - 1)}
          disabled={value <= 1}
          aria-label="Remove a consumer"
        >
          <Minus />
        </Button>
        <span
          className="w-8 text-center text-sm tabular-nums"
          aria-live="polite"
        >
          {value}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="size-10 sm:size-8"
          onClick={() => onChange(value + 1)}
          disabled={value >= 8}
          aria-label="Add a consumer"
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="min-w-0 border-r px-4 py-3 last:border-r-0">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-heading">{value}</dd>
      <dd className="text-label text-muted-foreground">{unit}</dd>
    </div>
  );
}

/* ---------- Total lag over time ---------- */

/** A clean axis maximum: 10, 20, 50, 100, 200, 500… at or above n. */
function niceMax(n: number) {
  const floor = Math.max(n, 10);
  const pow = 10 ** Math.floor(Math.log10(floor));
  return ([1, 2, 5, 10].find((m) => m * pow >= floor) ?? 10) * pow;
}

const W = 600;
const H = 160;

function LagChart({ history }: { history: number[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...history));
  const n = WINDOW - 1;
  // Newest point on the right edge; older points to its left, at half a second apart.
  const x = (i: number) => ((n - (history.length - 1 - i)) / n) * W;
  const y = (v: number) => H - (v / max) * H;
  const line = history
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join("");
  const area = `${line}L${x(history.length - 1).toFixed(1)},${H}L${x(0).toFixed(1)},${H}Z`;
  const last = history.at(-1) ?? 0;
  const h = hover !== null ? history[hover] : null;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const fromRight = Math.round(((r.right - e.clientX) / r.width) * n);
    const i = history.length - 1 - fromRight;
    setHover(i >= 0 && i < history.length ? i : null);
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-label">
        <span className="font-medium">Total lag, last 60 seconds</span>
        <span className="text-muted-foreground tabular-nums">
          {h !== null && hover !== null
            ? `${((history.length - 1 - hover) / 2).toFixed(1)} s ago: ${Math.round(h)} records`
            : `now: ${Math.round(last)} records`}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2">
        <div
          className="relative font-mono text-[11px] text-muted-foreground tabular-nums"
          aria-hidden
        >
          {[max, max / 2, 0].map((v, i) => (
            <span
              key={i}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(1 - v / max) * 100}%` }}
            >
              {v.toLocaleString("en-IN")}
            </span>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-36 w-full touch-none overflow-visible sm:h-40"
          role="img"
          aria-label={`Total lag over the last ${Math.round((history.length - 1) / 2)} seconds, now ${Math.round(last)} records`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {[0, 0.5, 1].map((f) => (
            <line
              key={f}
              x1={0}
              x2={W}
              y1={H * f}
              y2={H * f}
              className="stroke-border"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={area} className="fill-amber-500/10" />
          <path
            d={line}
            fill="none"
            className="stroke-amber-600 dark:stroke-amber-400"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {hover !== null && h !== null ? (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={0}
              y2={H}
              className="stroke-muted-foreground"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>
        <div
          className="col-start-2 mt-1 flex justify-between font-mono text-[11px] text-muted-foreground"
          aria-hidden
        >
          <span>60 s ago</span>
          <span>now</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Lag per partition ---------- */

function PartitionBars({
  state,
  settings,
}: {
  state: LagState;
  settings: LagSettings;
}) {
  const max = niceMax(Math.max(...state.lag));
  const inflow = arrivals(settings);
  const ids = consumerIds(settings.consumers);
  const idle = ids.filter((_, i) => !state.owners[i]?.length);
  const paused = state.pausedFor > 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-label">
        <span className="font-medium">Lag per partition, and who reads it</span>
        <span className="text-muted-foreground tabular-nums">
          scale 0 to {max.toLocaleString("en-IN")}
        </span>
      </div>
      <table className="mt-2 w-full text-label">
        <caption className="sr-only">Lag per partition</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Partition</th>
            <th scope="col">Read by</th>
            <th scope="col">Lag</th>
            <th scope="col">Records arriving per second</th>
          </tr>
        </thead>
        <tbody>
          {state.lag.map((lag, p) => {
            const owner = ids[state.owners.findIndex((o) => o.includes(p))];
            return (
              <tr key={p}>
                <th
                  scope="row"
                  className="w-10 py-1 pr-2 text-left font-mono font-normal"
                >
                  P{p}
                </th>
                <td
                  className={cn(
                    "w-16 py-1 pr-3 font-mono",
                    paused ? "text-warning" : "text-muted-foreground",
                  )}
                >
                  {paused ? "paused" : owner}
                </td>
                <td className="py-1">
                  <div className="flex items-center gap-2">
                    <div className="h-3 min-w-0 flex-1 bg-muted">
                      <div
                        className="mark h-full bg-amber-500 transition-[width] duration-100 motion-reduce:transition-none"
                        style={{
                          width: `${Math.min(100, (lag / max) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="w-12 shrink-0 text-right tabular-nums">
                      {Math.round(lag).toLocaleString("en-IN")}
                    </span>
                  </div>
                </td>
                <td className="hidden w-24 py-1 pl-3 text-right text-muted-foreground tabular-nums sm:table-cell">
                  {inflow[p] >= 10
                    ? Math.round(inflow[p])
                    : inflow[p].toFixed(1)}
                  /s in{settings.hotKey && p === 0 ? ", hot" : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {idle.length ? (
        <p className="mt-2 text-label text-muted-foreground">
          Idle, no partition left:{" "}
          <span className="font-mono">{idle.join(", ")}</span>
        </p>
      ) : null}
    </div>
  );
}
