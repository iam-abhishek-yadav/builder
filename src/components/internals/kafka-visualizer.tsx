"use client";

import { useMemo, useState } from "react";
import { PlaybackControls, SpeedSlider, usePlayback } from "@/components/dsa/player";
import { PredictPanel, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { simulate, type Group, type Kind, type Rec, type Step } from "@/lib/internals/kafka/engine";
import { defaultKafkaPreset, kafkaPresets } from "@/lib/internals/kafka/presets";
import { kafkaCheckpoints, kafkaPuzzle } from "@/lib/predict/kafka";
import { cn } from "@/lib/utils";

/**
 * Kafka playground: pick a scenario and step through it. Partitions are drawn as logs of records,
 * with a bar under each one per consumer group: committed, read but not committed, and unread.
 * The groups panel shows who owns which partition, and the log shows what each group processed.
 */
export function KafkaVisualizer() {
  const [presetId, setPresetId] = useState(defaultKafkaPreset.id);
  const preset = kafkaPresets.find((p) => p.id === presetId) ?? defaultKafkaPreset;
  const steps = useMemo(() => simulate(preset.scenario), [preset]);
  const pb = usePlayback(steps.length - 1, 2);
  const step = steps[pb.at];
  const [predicting, setPredicting] = useState(false);
  const checkpoints = useMemo(() => kafkaCheckpoints(steps), [steps]);
  const predict = usePredictMode({ pb, checkpoints, explainerKey: "how-it-works/kafka", enabled: predicting });
  const puzzle = predict.pending !== null ? kafkaPuzzle(steps, predict.pending) : null;
  // Width of the longest partition across the whole scenario, so lanes don't jump as records arrive.
  const width = Math.max(1, ...steps.at(-1)!.partitions.map((p) => p.length));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Scenarios">
        {kafkaPresets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPresetId(p.id);
              pb.goTo(0);
              predict.reset();
            }}
            aria-pressed={presetId === p.id}
            className={cn(
              "rounded-full border px-3 py-1 text-sm transition-colors",
              presetId === p.id ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
            )}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{preset.teaches}</p>

      <div className="rounded-xl border bg-muted/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Step {pb.at + 1}/{pb.end + 1}
            </span>
            <KindBadge kind={step.kind} />
          </div>
          <PredictToggle
            on={predicting}
            onChange={(on) => {
              setPredicting(on);
              pb.goTo(0);
              predict.reset();
            }}
          />
        </div>
        <p aria-live="polite" className="mt-2 min-h-12 text-[15px] leading-6 text-pretty">
          {puzzle ? "Paused. What happens next? Pick your answer below." : step.message}
        </p>
        <PlaybackControls pb={pb} racing={false} />
        <div className="mt-3 w-48">
          <SpeedSlider pb={pb} />
        </div>
        {predicting ? (
          <PredictPanel
            mode={predict}
            puzzle={puzzle}
            onContinue={pb.togglePlay}
            emptyText="No questions in this scenario. Pick another one."
            idleText={pb.at === 0 ? `Press Play. The scenario stops ${predict.score.total} times for you to guess what Kafka does next.` : undefined}
          />
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <section aria-label="Topic partitions" className="min-w-0 rounded-xl border p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-heading">Topic &ldquo;events&rdquo;</h3>
            <span className="text-xs text-muted-foreground">append-only, newest on the right</span>
          </div>
          <div className="mt-3 space-y-4 overflow-x-auto pb-1">
            {step.partitions.map((records, p) => (
              <Partition key={p} index={p} records={records} width={width} step={step} />
            ))}
          </div>
          {step.groups.length ? <BarLegend /> : null}
        </section>

        <div className="min-w-0 space-y-4">
          <section aria-label="Consumer groups" className="rounded-xl border p-4">
            <h3 className="text-sm font-heading">Consumer groups</h3>
            {step.groups.length ? (
              <div className="mt-3 space-y-3">
                {step.groups.map((g) => (
                  <GroupCard key={g.name} group={g} step={step} />
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No consumers yet. Records wait in the log until someone reads them.</p>
            )}
          </section>

          <section aria-label="Processed records" className="rounded-xl border p-4">
            <h3 className="text-sm font-heading">Processed</h3>
            {step.processed.length ? (
              <ol className="mt-2 max-h-56 space-y-1 overflow-y-auto font-mono text-xs">
                {step.processed.map((x, i) => (
                  <li key={i} className={cn("flex items-center gap-2", i === step.processed.length - 1 && step.kind === "poll" && "font-semibold")}>
                    <span className="text-muted-foreground">{x.consumer}</span>
                    <span className="truncate">
                      p{x.record.partition}@{x.record.offset} {x.record.value}
                    </span>
                    {x.duplicate ? <span className="rounded bg-red-500/15 px-1.5 text-red-700 dark:text-red-300">again</span> : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Nothing processed yet.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

const KIND_LABEL: Record<Kind, string> = {
  start: "Start",
  produce: "Produce",
  join: "Join",
  leave: "Leave",
  crash: "Crash",
  rebalance: "Rebalance",
  poll: "Read",
  idle: "Nothing to read",
  commit: "Commit",
};

function KindBadge({ kind }: { kind: Kind }) {
  return (
    <span
      className={cn(
        "rounded-md px-2 py-0.5 text-xs font-medium",
        kind === "crash" ? "bg-red-500/15 text-red-700 dark:text-red-300" : kind === "rebalance" ? "bg-amber-400/20 text-amber-800 dark:text-amber-300" : kind === "commit" ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" : "bg-foreground/10",
      )}
    >
      {KIND_LABEL[kind]}
    </span>
  );
}

/** A stable color per key, so readers can follow one key into its partition. */
const KEY_TONES = [
  "bg-sky-500/15 border-sky-500/40",
  "bg-amber-400/20 border-amber-500/40",
  "bg-emerald-500/15 border-emerald-500/40",
  "bg-violet-500/15 border-violet-500/40",
];
function keyTone(key: string | null) {
  if (key === null) return "bg-muted border-border";
  const n = Number(key.match(/\d+$/)?.[0] ?? key.length);
  return KEY_TONES[(n - 1 + KEY_TONES.length) % KEY_TONES.length];
}

const CELL = "w-[5.5rem] shrink-0";

function Partition({ index, records, width, step }: { index: number; records: Rec[]; width: number; step: Step }) {
  const lit = step.focus.partitions.includes(index);
  return (
    <div>
      <p className={cn("mb-1 text-xs font-medium", lit ? "text-viz-current" : "text-muted-foreground")}>Partition {index}</p>
      <ol className="flex gap-1" aria-label={`Partition ${index}: ${records.length} records`}>
        {Array.from({ length: width }, (_, i) => {
          const r = records[i];
          if (!r) return <li key={i} className={cn(CELL, "h-14 rounded-md border border-dashed opacity-40")} aria-hidden />;
          const hot = step.focus.records.includes(r.id);
          return (
            <li
              key={r.id}
              className={cn(CELL, "flex h-14 flex-col justify-between rounded-md border px-1.5 py-1 text-[11px] leading-tight", keyTone(r.key), hot && "ring-2 ring-viz-current")}
            >
              <span className="font-mono text-muted-foreground">#{r.offset}</span>
              <span className="truncate font-medium">{r.key ?? "no key"}</span>
              <span className="truncate text-muted-foreground">{r.value}</span>
            </li>
          );
        })}
      </ol>
      {step.groups.map((g) => (
        <OffsetBar key={g.name} group={g} partition={index} width={width} length={records.length} />
      ))}
    </div>
  );
}

/** Under each partition, one bar per group: committed (solid), read but not committed (striped), unread (empty). */
function OffsetBar({ group, partition, width, length }: { group: Group; partition: number; width: number; length: number }) {
  const committed = group.committed[partition];
  const position = group.position[partition];
  const owner = group.consumers.find((c) => c.partitions.includes(partition))?.id;
  return (
    <div className="mt-1 flex items-center gap-1" title={`${group.name}: committed ${committed}, read up to ${position}`}>
      {Array.from({ length: width }, (_, i) => (
        <span
          key={i}
          className={cn(
            CELL,
            "h-1.5 rounded-full",
            i >= length ? "bg-transparent" : i < committed ? "bg-emerald-500" : i < position ? "bg-[repeating-linear-gradient(45deg,#f59e0b_0_4px,transparent_4px_8px)]" : "bg-muted-foreground/20",
          )}
        />
      ))}
      <span className="ml-1 shrink-0 font-mono text-label whitespace-nowrap text-muted-foreground">
        {group.name}
        {owner ? ` · ${owner}` : " · unowned"} · committed {committed}
      </span>
    </div>
  );
}

function BarLegend() {
  return (
    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-1.5 w-5 rounded-full bg-emerald-500" /> committed
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-1.5 w-5 rounded-full bg-[repeating-linear-gradient(45deg,#f59e0b_0_4px,transparent_4px_8px)]" /> read, not committed
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-1.5 w-5 rounded-full bg-muted-foreground/20" /> not read yet
      </span>
    </div>
  );
}

function GroupCard({ group, step }: { group: Group; step: Step }) {
  const rebalancing = step.kind === "rebalance" && step.focus.group === group.name;
  return (
    <div className={cn("rounded-lg border p-3", rebalancing && "border-amber-500/60 bg-amber-400/10")}>
      <p className="text-xs font-medium">
        group &ldquo;{group.name}&rdquo;
        {rebalancing ? <span className="ml-2 text-amber-700 dark:text-amber-300">rebalancing</span> : null}
      </p>
      {group.consumers.length ? (
        <ul className="mt-2 space-y-1.5">
          {group.consumers.map((c) => {
            const lit = step.focus.consumers.includes(c.id) && step.focus.group === group.name;
            return (
              <li key={c.id} className={cn("flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-xs", lit && "ring-2 ring-viz-current")}>
                <span className="font-mono">{c.id}</span>
                <span className="text-muted-foreground">
                  {c.partitions.length ? c.partitions.map((p) => `p${p}`).join(" ") : step.kind === "join" && lit ? "joining…" : "idle"}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">No live consumers.</p>
      )}
    </div>
  );
}
