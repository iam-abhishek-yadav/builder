"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { PlaybackControls, usePlayback } from "@/components/dsa/player";
import { simulate, type Action, type Node, type Scenario, type Step } from "@/lib/internals/url-shortener/engine";
import { defaultShortenerPreset, shortenerPresets } from "@/lib/internals/url-shortener/presets";
import { cn } from "@/lib/utils";

const NAMES: Record<Node, string> = {
  browser: "Browser",
  appA: "Server A",
  appB: "Server B",
  counter: "Redis counter",
  cache: "Redis cache",
  db: "Postgres",
  queue: "Click queue",
};

/**
 * URL shortener playground, embedded in the article. Pick a scenario and step through each
 * request as it moves between the browser, the app servers, Redis, Postgres and the click queue.
 * "Try it" adds your own actions after the current scenario.
 */
export function UrlShortenerVisualizer() {
  const [presetId, setPresetId] = useState<string | null>(defaultShortenerPreset.id);
  const [scenario, setScenario] = useState<Scenario>(defaultShortenerPreset.scenario);
  const steps = useMemo(() => simulate(scenario), [scenario]);
  const pb = usePlayback(steps.length - 1, 2);
  const step = steps[pb.at];
  const [url, setUrl] = useState("https://example.com/my/very/long/page?utm=launch");
  // After "Try it" adds actions, play from the first new step once the new steps exist.
  const jumpTo = useRef<number | null>(null);
  useEffect(() => {
    const target = jumpTo.current;
    if (target === null || target >= steps.length) return;
    jumpTo.current = null;
    pb.goTo(target);
    pb.togglePlay();
  }, [steps, pb]);

  function pick(id: string) {
    const p = shortenerPresets.find((x) => x.id === id)!;
    setPresetId(id);
    setScenario(p.scenario);
    pb.goTo(0);
  }

  /** Adds actions after everything so far, then plays from the first new step. */
  function add(...actions: Action[]) {
    jumpTo.current = steps.length;
    setPresetId(null);
    setScenario((s) => ({ ...s, actions: [...s.actions, ...actions] }));
  }

  const last = steps.at(-1)!;
  const links = last.rows;

  return (
    <div className="not-prose my-8 space-y-4 rounded-2xl border p-4 sm:p-5">
      <div>
        <p className="font-mono text-[11px] font-medium tracking-widest text-brand uppercase">Interactive</p>
        <p className="mt-1 font-semibold">Watch a request move through the design</p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Scenarios">
        {shortenerPresets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => pick(p.id)}
            aria-pressed={presetId === p.id}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs transition-colors",
              presetId === p.id ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
            )}
          >
            {p.name}
          </button>
        ))}
        {presetId === null ? <span className="rounded-full border border-dashed px-2.5 py-1 text-xs text-muted-foreground">Your run</span> : null}
      </div>
      {presetId ? <p className="text-sm text-muted-foreground">{shortenerPresets.find((p) => p.id === presetId)?.teaches}</p> : null}

      <div className="rounded-xl bg-muted/40 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            Step {pb.at + 1}/{pb.end + 1}
          </span>
          {step.hop ? (
            <span className="inline-flex flex-wrap items-center gap-1 rounded-md bg-background px-2 py-0.5 text-xs">
              <span className="font-medium">{NAMES[step.hop.from]}</span>
              <ArrowRight className="size-3 text-muted-foreground" aria-label="to" />
              <span className="font-medium">{NAMES[step.hop.to]}</span>
              <code className="ml-1 font-mono text-[11px] text-muted-foreground">{step.hop.label}</code>
            </span>
          ) : null}
          {step.result ? (
            <span
              className={cn(
                "rounded-md px-2 py-0.5 font-mono text-[11px]",
                step.result.tone === "ok" ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" : step.result.tone === "error" ? "bg-red-500/15 text-red-700 dark:text-red-300" : "bg-sky-500/15 text-sky-800 dark:text-sky-300",
              )}
            >
              {step.result.text}
            </span>
          ) : null}
        </div>
        <p aria-live="polite" className="mt-2 min-h-12 text-sm leading-6 text-pretty">
          {step.message}
        </p>
        <PlaybackControls pb={pb} racing={false} />
      </div>

      <Diagram step={step} />

      <details className="group rounded-xl border">
        <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
          Try it yourself <span className="text-muted-foreground">(adds steps after the current scenario)</span>
        </summary>
        <div className="space-y-3 border-t p-3">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add({ type: "create", url: url.trim(), server: "A" });
            }}
          >
            <label htmlFor="shorten-url" className="sr-only">
              Long URL
            </label>
            <input
              id="shorten-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="min-w-0 flex-1 rounded-md border bg-background px-2.5 py-1.5 font-mono text-xs"
            />
            <SmallButton type="submit">Shorten on A</SmallButton>
            <SmallButton onClick={() => add({ type: "create", url: url.trim(), server: "B" })}>on B</SmallButton>
          </form>
          {links.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Open:</span>
              {links.map((r) => (
                <SmallButton key={r.code} onClick={() => add({ type: "open", code: r.code })}>
                  /{r.code}
                </SmallButton>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            <SmallButton onClick={() => add({ type: "open", code: "nope42" })}>Open an unknown code</SmallButton>
            <SmallButton onClick={() => add({ type: "wait", minutes: 60 })}>Wait an hour</SmallButton>
            <SmallButton onClick={() => add({ type: "crash", server: "A" })}>Crash server A</SmallButton>
            <SmallButton onClick={() => add({ type: "worker" })}>Run click worker</SmallButton>
            <SmallButton onClick={() => add({ type: "redirect", status: last.redirect === 302 ? 301 : 302 })}>
              Switch to {last.redirect === 302 ? "301" : "302"}
            </SmallButton>
          </div>
        </div>
      </details>
    </div>
  );
}

function SmallButton({ children, type = "button", onClick }: { children: React.ReactNode; type?: "button" | "submit"; onClick?: () => void }) {
  return (
    <button type={type} onClick={onClick} className="rounded-md border px-2 py-1 font-mono text-xs transition-colors hover:border-foreground/40">
      {children}
    </button>
  );
}

function Diagram({ step }: { step: Step }) {
  const role = (n: Node) => (step.hop?.from === n ? "from" : step.hop?.to === n ? "to" : step.focus === n ? "to" : null);
  const host = (u: string) => {
    try {
      return new URL(u).hostname;
    } catch {
      return u;
    }
  };
  const lit = (code: string) => step.lit === code;

  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
      <Box name="browser" role={role("browser")}>
        {step.browser.length ? (
          <ul className="space-y-0.5">
            {step.browser.map((b) => (
              <li key={b.code} className={cn("truncate", lit(b.code) && "font-semibold")}>
                remembers 301 /{b.code}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-muted-foreground">no remembered redirects</span>
        )}
      </Box>

      <div className="grid gap-2">
        {(["A", "B"] as const).map((s) => {
          const b = step.blocks[s];
          return (
            <Box key={s} name={s === "A" ? "appA" : "appB"} role={role(s === "A" ? "appA" : "appB")}>
              {b ? (
                <span>
                  block next <span className="font-semibold">{b.next.toLocaleString("en-US")}</span> → {b.last.toLocaleString("en-US")}
                </span>
              ) : (
                <span className="text-muted-foreground">no block</span>
              )}
            </Box>
          );
        })}
        <p className="px-1 text-[11px] text-muted-foreground">redirects: {step.redirect}</p>
      </div>

      <div className="grid gap-2">
        <Box name="counter" role={role("counter")}>
          counter = <span className="font-semibold">{step.counter.toLocaleString("en-US")}</span>
        </Box>
        <Box name="cache" role={role("cache")}>
          {step.cache.length ? (
            <ul className="space-y-0.5">
              {step.cache.map((c) => (
                <li key={c.code} className={cn("truncate", lit(c.code) && "font-semibold text-brand")}>
                  l:{c.code} → {host(c.url)} <span className="text-muted-foreground">({c.expiresAt - step.now}m)</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">empty</span>
          )}
        </Box>
        <Box name="db" role={role("db")}>
          {step.rows.length ? (
            <ul className="space-y-0.5">
              {step.rows.map((r) => (
                <li key={r.code} className={cn("truncate", lit(r.code) && "font-semibold text-brand")}>
                  {r.code} → {host(r.url)}
                  {r.expiresAt !== null ? <span className="text-muted-foreground"> (expires {r.expiresAt <= step.now ? "passed" : `in ${r.expiresAt - step.now}m`})</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">no rows</span>
          )}
        </Box>
        <Box name="queue" role={role("queue")}>
          {step.queue.length} waiting
          {Object.keys(step.clicks).length ? (
            <span className="text-muted-foreground">
              {" "}
              · counted:{" "}
              {Object.entries(step.clicks)
                .map(([c, n]) => `${c} ${n}`)
                .join(", ")}
            </span>
          ) : null}
        </Box>
      </div>
    </div>
  );
}

function Box({ name, role, children }: { name: Node; role: "from" | "to" | null; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-lg border bg-background p-2.5 font-mono text-[11px] leading-5 transition-shadow",
        role === "to" && "border-brand ring-2 ring-brand/40",
        role === "from" && "border-amber-500 ring-2 ring-amber-400/40",
      )}
    >
      <p className="mb-1 font-sans text-xs font-semibold">{NAMES[name]}</p>
      {children}
    </div>
  );
}
