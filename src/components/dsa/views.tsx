"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import type { ArrayView, CallsView, GraphView, GridView, TableView, TimelineView, Tone, TreeNode, TreeView, Var, View } from "@/lib/dsa/problems/types";
import { cn } from "@/lib/utils";

/** Renders one step's view. `tree` is the run's recursion tree (tree views only). */
export function StepView({ view, tree, compact }: { view: View; tree?: TreeNode[]; compact?: boolean }) {
  switch (view.kind) {
    case "array":
      return <ArrayPanel view={view} compact={compact} />;
    case "tree":
      return <TreePanel view={view} nodes={tree ?? []} compact={compact} />;
    case "grid":
      return <GridPanel view={view} compact={compact} />;
    case "table":
      return <TablePanel view={view} compact={compact} />;
    case "calls":
      return <CallsPanel view={view} compact={compact} />;
    case "graph":
      return <GraphPanel view={view} compact={compact} />;
    case "timeline":
      return <TimelinePanel view={view} compact={compact} />;
  }
}

const toneClass: Record<Tone, string> = {
  idle: "border-border bg-card",
  active: "border-viz-current bg-viz-current/15",
  compare: "border-amber-500 bg-amber-400/25",
  good: "border-emerald-500 bg-emerald-500/20",
  bad: "border-red-500 bg-red-500/15",
  dim: "border-border bg-card opacity-35",
  write: "border-sky-500 bg-sky-500/20",
};

const barTone: Record<Tone, string> = {
  idle: "bg-foreground/25",
  active: "bg-viz-current",
  compare: "bg-amber-400",
  good: "bg-emerald-500",
  bad: "bg-red-500",
  dim: "bg-foreground/25 opacity-35",
  write: "bg-sky-500",
};

function Vars({ vars }: { vars: Var[] }) {
  if (!vars.length) return null;
  return (
    <dl className="mt-3 flex flex-wrap gap-2 text-xs">
      {vars.map((v) => (
        <div
          key={v.label}
          className={cn(
            "flex items-center gap-1.5 rounded-md border px-2 py-1",
            v.tone === "good" && "border-emerald-500/50 bg-emerald-500/10",
            v.tone === "bad" && "border-red-500/50 bg-red-500/10",
            v.tone === "accent" && "border-viz-current/50 bg-viz-current/10",
          )}
        >
          <dt className="text-muted-foreground">{v.label}</dt>
          <dd className="font-mono font-medium">{v.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Results({ results }: { results?: { label: string; items: string[] } }) {
  if (!results) return null;
  return (
    <div className="mt-3">
      <p className="text-xs text-muted-foreground">
        {results.label} <span className="font-mono">({results.items.length})</span>
      </p>
      <ul className="mt-1.5 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
        {results.items.map((it, i) => (
          <li key={i} className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-label">
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Array ---------- */

function ArrayPanel({ view, compact }: { view: ArrayView; compact?: boolean }) {
  const { cells, pointers, window: win, bars } = view;
  const n = cells.length;
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  const max = bars ? Math.max(1, ...cells.map((c) => Number(c.value))) : 1;
  const winClass =
    win?.tone === "bad" ? "bg-red-500/10 ring-1 ring-red-500/40" : win?.tone === "water" ? "bg-sky-500/30" : "bg-emerald-500/15 ring-1 ring-emerald-500/40";

  return (
    <div>
      <div className={cn("relative grid gap-1", bars ? (compact ? "h-32" : "h-48") : "")} style={cols}>
        {win ? (
          <div
            aria-hidden
            className={cn("pointer-events-none rounded-md", winClass, bars ? "self-end" : "-m-0.5")}
            style={{
              gridColumn: `${win.from + 1} / ${win.to + 2}`,
              gridRow: 1,
              height: bars && win.level !== undefined ? `${(win.level / max) * 100}%` : undefined,
            }}
          />
        ) : null}
        {cells.map((c, i) =>
          bars ? (
            <div key={i} className="flex h-full items-end" style={{ gridColumn: i + 1, gridRow: 1 }}>
              <div
                className={cn("w-full rounded-none transition-[height,background-color] duration-150 motion-reduce:transition-none", barTone[c.tone])}
                style={{ height: `${Math.max(2, (Number(c.value) / max) * 100)}%` }}
              />
            </div>
          ) : (
            <div
              key={i}
              style={{ gridColumn: i + 1, gridRow: 1 }}
              className={cn(
                "relative grid place-items-center rounded-md border font-mono transition-colors duration-150 motion-reduce:transition-none",
                compact ? "h-8 text-xs" : "h-11 text-sm",
                toneClass[c.tone],
              )}
            >
              {c.value}
            </div>
          ),
        )}
      </div>
      {bars ? (
        <div className="mt-1 grid gap-1 font-mono text-label text-muted-foreground" style={cols}>
          {cells.map((c, i) => (
            <span key={i} className="text-center">
              {c.value}
            </span>
          ))}
        </div>
      ) : null}
      <div className="mt-1 grid gap-1 font-mono text-[9px] text-muted-foreground/70" style={cols} aria-hidden>
        {cells.map((_, i) => (
          <span key={i} className="text-center">
            {i}
          </span>
        ))}
      </div>
      <div className="grid min-h-6 gap-1 font-mono text-label font-semibold" style={cols} aria-hidden>
        {cells.map((_, i) => {
          const labels = pointers.filter((p) => p.index === i).map((p) => p.label);
          return (
            <span key={i} className="flex flex-col items-center leading-3">
              {labels.length ? <span>▲</span> : null}
              {labels.map((l) => (
                <span key={l} className="text-amber-700 dark:text-amber-400">
                  {l}
                </span>
              ))}
            </span>
          );
        })}
      </div>
      {view.map ? <MapPanel map={view.map} compact={compact} /> : null}
      {compact ? null : <Vars vars={view.vars} />}
    </div>
  );
}

function MapPanel({ map, compact }: { map: NonNullable<ArrayView["map"]>; compact?: boolean }) {
  return (
    <div className="mt-3">
      <p className="text-xs text-muted-foreground">
        {map.label} <span className="font-mono">({map.entries.length})</span>
      </p>
      <ul className={cn("mt-1.5 flex flex-wrap gap-1.5 overflow-y-auto", compact ? "max-h-16" : "max-h-32")}>
        {map.entries.length ? (
          map.entries.map((e, i) => (
            <li
              // Stacks can hold the same value twice, so the position is part of the key.
              key={`${i}:${e.key}`}
              className={cn(
                "rounded-md border px-1.5 py-0.5 font-mono transition-colors duration-150 motion-reduce:transition-none",
                compact ? "text-[10px]" : "text-[11px]",
                toneClass[e.tone ?? "idle"],
              )}
            >
              {e.key}
              {e.value ? <span className="text-muted-foreground"> → </span> : null}
              {e.value}
            </li>
          ))
        ) : (
          <li className="font-mono text-xs text-muted-foreground">empty</li>
        )}
      </ul>
    </div>
  );
}

/* ---------- Tree ---------- */

const LEVEL = 58;
const NODE_H = 24;

function layout(nodes: TreeNode[]) {
  const children = new Map<number, number[]>();
  for (const n of nodes) if (n.parent !== null) children.set(n.parent, [...(children.get(n.parent) ?? []), n.id]);
  const nodeW = Math.max(40, ...nodes.map((n) => n.label.length * 6.6 + 14));
  const gap = 10;
  const pos = new Map<number, { x: number; y: number; depth: number }>();
  let leaf = 0;
  let maxDepth = 0;
  const place = (id: number, depth: number): number => {
    maxDepth = Math.max(maxDepth, depth);
    const kids = children.get(id) ?? [];
    let x: number;
    if (!kids.length) x = leaf++ * (nodeW + gap) + nodeW / 2;
    else {
      const xs = kids.map((k) => place(k, depth + 1));
      x = (xs[0] + xs[xs.length - 1]) / 2;
    }
    pos.set(id, { x, y: depth * LEVEL + NODE_H / 2 + 4, depth });
    return x;
  };
  for (const n of nodes) if (n.parent === null) place(n.id, 0);
  return { pos, nodeW, width: Math.max(leaf, 1) * (nodeW + gap), height: maxDepth * LEVEL + NODE_H + 24 };
}

function TreePanel({ view, nodes, compact }: { view: TreeView; nodes: TreeNode[]; compact?: boolean }) {
  const { pos, nodeW, width, height } = useMemo(() => layout(nodes), [nodes]);
  const scroller = useRef<HTMLDivElement>(null);
  const current = view.current;

  // Keep the current call in view on wide trees.
  useEffect(() => {
    const el = scroller.current;
    if (!el || compact || current === null) return;
    const p = pos.get(current);
    if (!p) return;
    const scale = el.scrollWidth / width;
    const target = p.x * scale - el.clientWidth / 2;
    if (Math.abs(el.scrollLeft - target) > el.clientWidth / 3) el.scrollLeft = target;
  }, [current, pos, width, compact]);

  const onPath = new Set<number>();
  for (let id = current; id !== null && id !== undefined; id = nodes[id]?.parent ?? null) onPath.add(id);
  const visible = nodes.slice(0, view.count);

  return (
    <div>
      <div ref={scroller} className={cn("overflow-x-auto rounded-lg border bg-muted/20", compact ? "" : "max-h-[26rem] overflow-y-auto")}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={compact ? { width: "100%", height: Math.min(220, height) } : { width: Math.max(width, 320), minWidth: "100%", height }}
          role="img"
          aria-label={`Recursion tree with ${view.count} calls so far`}
          className="block"
          preserveAspectRatio="xMidYMin meet"
        >
          {visible.map((n) => {
            if (n.parent === null) return null;
            const a = pos.get(n.parent)!;
            const b = pos.get(n.id)!;
            const hot = onPath.has(n.id);
            return (
              <line
                key={`e${n.id}`}
                x1={a.x}
                y1={a.y + NODE_H / 2}
                x2={b.x}
                y2={b.y - NODE_H / 2}
                className={hot ? "stroke-viz-current" : "stroke-foreground/25"}
                strokeWidth={hot ? 2 : 1}
                strokeDasharray={n.status === "pruned" ? "3 3" : undefined}
              />
            );
          })}
          {visible.map((n) => {
            const p = pos.get(n.id)!;
            const isCur = n.id === current;
            const fill = isCur
              ? "fill-viz-current"
              : n.status === "solution"
                ? "fill-emerald-500/20"
                : n.status === "pruned"
                  ? "fill-red-500/10"
                  : n.status === "cached"
                    ? "fill-sky-500/20"
                    : "fill-card";
            const stroke =
              n.status === "solution" ? "stroke-emerald-500" : n.status === "pruned" ? "stroke-red-500" : n.status === "cached" ? "stroke-sky-500" : onPath.has(n.id) ? "stroke-viz-current" : "stroke-foreground/30";
            const returned = n.resolveOrder !== undefined && n.resolveOrder < view.resolved && n.result !== undefined;
            return (
              <g key={n.id}>
                <rect x={p.x - nodeW / 2} y={p.y - NODE_H / 2} width={nodeW} height={NODE_H} rx={6} className={cn(fill, stroke)} strokeDasharray={n.status === "pruned" ? "3 3" : undefined} />
                <text x={p.x} y={p.y + 4} textAnchor="middle" className={cn("font-mono text-[11px]", isCur ? "fill-white" : n.status === "pruned" ? "fill-red-700 dark:fill-red-400" : "fill-foreground")}>
                  {n.label}
                </text>
                {returned ? (
                  <text x={p.x} y={p.y + NODE_H / 2 + 12} textAnchor="middle" className="fill-emerald-700 font-mono text-label font-semibold dark:fill-emerald-400">
                    ={n.result}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
      {compact ? null : (
        <>
          <Vars vars={view.vars} />
          <Results results={view.results} />
        </>
      )}
    </div>
  );
}

/* ---------- Grid ---------- */

function GridPanel({ view, compact }: { view: GridView; compact?: boolean }) {
  const cols = view.cells[0]?.length ?? 0;
  return (
    <div>
      <div
        className={cn("mx-auto grid", cols > 6 ? "gap-0.5" : "gap-1", compact ? "max-w-48" : cols > 6 ? "max-w-sm" : "max-w-xs")}
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        role="img"
        aria-label={view.cells.map((row) => row.map((c) => c.text || "·").join(" ")).join(" / ")}
      >
        {view.cells.flatMap((row, r) =>
          row.map((c, ci) => (
            <div
              key={`${r},${ci}`}
              className={cn(
                "grid aspect-square place-items-center rounded-md border font-mono font-semibold transition-colors duration-150 motion-reduce:transition-none",
                compact ? "text-xs" : cols > 6 ? "text-base" : "text-lg",
                toneClass[c.tone],
                view.checker && c.tone === "idle" && (r + ci) % 2 === 1 && "bg-muted/60",
                view.boxes && c.tone === "idle" && (Math.floor(r / view.boxes) + Math.floor(ci / view.boxes)) % 2 === 1 && "bg-muted",
              )}
            >
              {c.text}
            </div>
          )),
        )}
      </div>
      {compact ? null : (
        <>
          <Vars vars={view.vars} />
          <Results results={view.results} />
        </>
      )}
    </div>
  );
}

/* ---------- Table ---------- */

function TablePanel({ view, compact }: { view: TableView; compact?: boolean }) {
  const key = (r: number, c: number) => `${r},${c}`;
  const deps = new Set((view.deps ?? []).map(([r, c]) => key(r, c)));
  const path = new Set((view.path ?? []).map(([r, c]) => key(r, c)));
  const cur = view.current ? key(...view.current) : null;
  return (
    <div>
      <div className="overflow-x-auto">
        <table className={cn("mx-auto border-separate border-spacing-1 font-mono", compact ? "text-[10px]" : "text-xs")}>
          <thead>
            <tr>
              <th />
              {view.colLabels.map((c, i) => (
                <th key={i} scope="col" className="px-1 font-normal text-muted-foreground">
                  {c || "∅"}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.values.map((row, r) => (
              <tr key={r}>
                <th scope="row" className="pr-1 text-right font-normal whitespace-nowrap text-muted-foreground">
                  {view.rowLabels[r] || "∅"}
                </th>
                {row.map((v, c) => {
                  const k = key(r, c);
                  return (
                    <td
                      key={c}
                      className={cn(
                        "rounded-md border text-center transition-colors duration-150 motion-reduce:transition-none",
                        compact ? "h-6 min-w-6 px-0.5" : "h-9 min-w-9 px-1",
                        k === cur ? toneClass.active : path.has(k) ? toneClass.good : deps.has(k) ? toneClass.compare : v === null ? "border-dashed border-border" : toneClass.idle,
                      )}
                    >
                      {v ?? ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {compact ? null : <Vars vars={view.vars} />}
    </div>
  );
}

/* ---------- Call stack ---------- */

function CallsPanel({ view, compact }: { view: CallsView; compact?: boolean }) {
  const shown = compact ? 4 : 8;
  const frames = view.stack.slice(-shown);
  const hidden = view.stack.length - frames.length;
  return (
    <div>
      <div className={cn("flex flex-col-reverse gap-1 rounded-lg border bg-muted/20 p-2", compact ? "min-h-28" : "min-h-56")}>
        {hidden > 0 ? <p className="text-center font-mono text-label text-muted-foreground">… {hidden} more below</p> : null}
        {frames.map((f, i) => {
          const top = i === frames.length - 1;
          return (
            <div
              key={`${view.stack.length - frames.length + i}`}
              className={cn("rounded-md border px-2 font-mono", compact ? "py-0.5 text-[10px]" : "py-1 text-xs", top ? toneClass.active : toneClass.idle)}
            >
              {f}
            </div>
          );
        })}
      </div>
      <Vars vars={view.vars} />
    </div>
  );
}

/* ---------- Graph ---------- */

const GW = 440;
const GH = 290;

const nodeFill: Record<Tone, string> = {
  idle: "fill-card stroke-foreground/40",
  active: "fill-viz-current stroke-viz-current",
  compare: "fill-amber-400/30 stroke-amber-500",
  good: "fill-emerald-500/20 stroke-emerald-500",
  bad: "fill-red-500/15 stroke-red-500",
  dim: "fill-card stroke-foreground/20 opacity-40",
  write: "fill-sky-500/20 stroke-sky-500",
};

const edgeStroke: Record<Tone, string> = {
  idle: "stroke-foreground/30",
  active: "stroke-viz-current",
  compare: "stroke-amber-500",
  good: "stroke-emerald-500",
  bad: "stroke-red-500",
  dim: "stroke-foreground/12",
  write: "stroke-sky-500",
};

const arrowFill: Record<Tone, string> = {
  idle: "fill-foreground/30",
  active: "fill-viz-current",
  compare: "fill-amber-500",
  good: "fill-emerald-500",
  bad: "fill-red-500",
  dim: "fill-foreground/12",
  write: "fill-sky-500",
};

function GraphPanel({ view, compact }: { view: GraphView; compact?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const n = view.nodes.length;
  const r = Math.max(15, Math.max(...view.nodes.map((x) => x.label.length)) * 3.6 + 8);
  const pad = r + 16;
  const at = (i: number): [number, number] => {
    const p = view.pos?.[i];
    if (p) return [pad + p[0] * (GW - 2 * pad), pad + p[1] * (GH - 2 * pad)];
    if (n === 1) return [GW / 2, GH / 2];
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [GW / 2 + (GW / 2 - pad) * Math.cos(a), GH / 2 + (GH / 2 - pad) * Math.sin(a)];
  };
  const tones = [...new Set(view.edges.filter((e) => e.arrow).map((e) => e.tone ?? "idle"))];

  return (
    <div>
      <svg
        viewBox={`0 0 ${GW} ${GH}`}
        className={cn("mx-auto block w-full", compact ? "max-h-52" : "max-h-80")}
        role="img"
        aria-label={`Graph with ${n} nodes: ${view.nodes.map((x) => `${x.label}${x.badge ? ` (${x.badge})` : ""}`).join(", ")}`}
      >
        <defs>
          {tones.map((t) => (
            <marker key={t} id={`${uid}-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className={arrowFill[t]} />
            </marker>
          ))}
        </defs>
        {view.edges.map((e, k) => {
          const [x1, y1] = at(e.from);
          const [x2, y2] = at(e.to);
          const len = Math.hypot(x2 - x1, y2 - y1) || 1;
          const ux = (x2 - x1) / len;
          const uy = (y2 - y1) / len;
          const end = e.arrow ? r + 3 : r;
          const tone = e.tone ?? "idle";
          const hot = tone !== "idle" && tone !== "dim";
          return (
            <g key={k}>
              <line
                x1={x1 + ux * r}
                y1={y1 + uy * r}
                x2={x2 - ux * end}
                y2={y2 - uy * end}
                className={cn(edgeStroke[tone], "transition-colors duration-150 motion-reduce:transition-none")}
                strokeWidth={hot ? 2.5 : 1.5}
                strokeDasharray={e.dashed ? "5 4" : undefined}
                markerEnd={e.arrow ? `url(#${uid}-${tone})` : undefined}
              />
              {e.label ? (
                <g>
                  <rect x={(x1 + x2) / 2 - 9} y={(y1 + y2) / 2 - 8} width={18} height={15} rx={4} className="fill-background" />
                  <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 + 3.5} textAnchor="middle" className={cn("font-mono text-[10px]", hot ? "fill-foreground font-semibold" : "fill-muted-foreground")}>
                    {e.label}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}
        {view.nodes.map((node, i) => {
          const [x, y] = at(i);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={r} strokeWidth={2} className={cn(nodeFill[node.tone], "transition-colors duration-150 motion-reduce:transition-none")} />
              <text x={x} y={y + 4} textAnchor="middle" className={cn("font-mono text-[11px] font-semibold", node.tone === "active" ? "fill-white" : "fill-foreground")}>
                {node.label}
              </text>
              {node.badge ? (
                <text x={x} y={y + r + 12} textAnchor="middle" className="fill-muted-foreground font-mono text-label">
                  {node.badge}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {view.list ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">{view.list.label}</span>
          {view.list.items.length ? (
            view.list.items.map((it, i) => (
              <span key={i} className="rounded border border-sky-500/50 bg-sky-500/10 px-1.5 py-0.5 font-mono text-label">
                {it}
              </span>
            ))
          ) : (
            <span className="font-mono text-muted-foreground">empty</span>
          )}
        </div>
      ) : null}
      {compact ? null : (
        <>
          <Vars vars={view.vars} />
          <Results results={view.results} />
        </>
      )}
    </div>
  );
}

/* ---------- Timeline ---------- */

function TimelinePanel({ view, compact }: { view: TimelineView; compact?: boolean }) {
  const span = Math.max(1, view.max - view.min);
  const x = (t: number) => `${((t - view.min) / span) * 100}%`;
  const step = span <= 12 ? 1 : span <= 24 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = Math.ceil(view.min / step) * step; t <= view.max; t += step) ticks.push(t);
  return (
    <div>
      <div
        className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1"
        role="img"
        aria-label={view.rows.map((r) => `${r.label}: ${r.bars.map((b) => `${b.from}–${b.to}`).join(", ") || "empty"}`).join("; ")}
      >
        {view.rows.map((row, i) => (
          <div key={i} className="contents">
            <span className="font-mono text-label text-muted-foreground">{row.label}</span>
            <div className={cn("relative", compact ? "h-5" : "h-7")}>
              <div aria-hidden className="absolute inset-y-1/2 right-0 left-0 border-t border-dashed border-foreground/10" />
              {row.bars.map((b, k) => (
                <div
                  key={k}
                  className={cn(
                    "absolute inset-y-0.5 grid place-items-center overflow-hidden rounded-md border font-mono text-label transition-colors duration-150 motion-reduce:transition-none",
                    toneClass[b.tone],
                  )}
                  style={{ left: x(b.from), width: `max(6px, calc(${x(b.to)} - ${x(b.from)}))` }}
                >
                  {compact ? null : `${b.from}–${b.to}`}
                </div>
              ))}
              {view.marker !== undefined && view.marker !== null ? (
                <div aria-hidden className="absolute -inset-y-0.5 w-0.5 -translate-x-1/2 bg-viz-current" style={{ left: x(view.marker) }} />
              ) : null}
            </div>
          </div>
        ))}
        <span />
        <div className="relative h-4 font-mono text-[9px] text-muted-foreground/70" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: x(t) }}>
              {t}
            </span>
          ))}
        </div>
      </div>
      {compact ? null : (
        <>
          <Vars vars={view.vars} />
          <Results results={view.results} />
        </>
      )}
    </div>
  );
}
