"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { PlaybackControls, SpeedSlider, usePlayback } from "@/components/dsa/player";
import { PredictPanel, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { hashKey, simulate, type Group, type Kind, type Rec, type Step } from "@/lib/internals/kafka/engine";
import { defaultKafkaPreset, kafkaPresets } from "@/lib/internals/kafka/presets";
import { kafkaCheckpoints, kafkaPuzzle } from "@/lib/predict/kafka";
import { cn } from "@/lib/utils";

/**
 * Kafka playground: pick a scenario and step through it. The stage reads left to right the way a
 * record travels: the producer and its partitioner, the topic's partitions (one append-only log
 * per row, with each group's committed and read positions under it), and, at the end of each row,
 * which consumer in each group owns that partition and how far behind it is.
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
  // Width of the longest partition across the whole scenario, so logs don't jump as records arrive.
  const width = Math.max(3, ...steps.at(-1)!.partitions.map((p) => p.length));
  // Every group that ever exists, so owner columns keep their place before a group's first join.
  const groupNames = steps.at(-1)!.groups.map((g) => g.name);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Scenarios">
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
              "min-h-10 rounded-md border px-3 py-1.5 text-left text-sm leading-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:py-1",
              presetId === p.id ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
            )}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p className="max-w-3xl text-sm text-pretty text-muted-foreground">
        {preset.teaches}
        {preset.id === "lag" ? (
          <>
            {" "}
            <a href="#lag-lab" className="text-foreground underline underline-offset-4 hover:no-underline">
              Watch lag live in the lab below
            </a>
            .
          </>
        ) : null}
      </p>

      <div className="rounded-lg border bg-secondary p-3 sm:p-4">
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
        <p aria-live="polite" className="mt-2 min-h-18 text-[15px] leading-6 text-pretty sm:min-h-12">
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

      <figure className="rounded-lg border" aria-label="Kafka cluster">
        <div className="grid lg:grid-cols-[13rem_minmax(0,1fr)]">
          <Producer step={step} />
          <Topic step={step} width={width} groupNames={groupNames} />
        </div>
        <Legend step={step} />
      </figure>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-label="Consumer groups" className="min-w-0 rounded-lg border p-4">
          <h3 className="text-sm font-heading">Consumer groups</h3>
          {step.groups.length ? (
            <div className="mt-3 space-y-3">
              {step.groups.map((g) => (
                <GroupCard key={g.name} group={g} step={step} />
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">No consumers yet. Records wait in the log until someone reads them, and stay after.</p>
          )}
        </section>

        <section aria-label="Processed records" className="min-w-0 rounded-lg border p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-heading">What the handlers saw</h3>
            {step.processed.some((x) => x.duplicate) ? (
              <span className="text-xs text-error">{step.processed.filter((x) => x.duplicate).length} seen twice</span>
            ) : null}
          </div>
          {step.processed.length ? (
            <ol className="mt-2 max-h-56 space-y-1 overflow-y-auto font-mono text-xs">
              {step.processed.map((x, i) => (
                <li key={i} className={cn("flex items-center gap-2", i === step.processed.length - 1 && step.kind === "poll" && "font-semibold")}>
                  <span className="w-20 shrink-0 truncate text-muted-foreground">{x.consumer}</span>
                  <span className="min-w-0 truncate">
                    P{x.record.partition} #{x.record.offset} {x.record.key ?? "no key"}: {x.record.value}
                  </span>
                  {x.duplicate ? <span className="shrink-0 bg-error-subtle px-1.5 text-error">again</span> : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Nothing processed yet.</p>
          )}
        </section>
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
        kind === "crash"
          ? "bg-error-subtle text-error"
          : kind === "rebalance"
            ? "bg-warning-subtle text-warning"
            : kind === "commit"
              ? "bg-success-subtle text-success"
              : "bg-foreground/10",
      )}
    >
      {KIND_LABEL[kind]}
    </span>
  );
}

/* ---------- Producer ---------- */

/** A stable tone per key, so readers can follow one key into its partition. No key stays neutral. */
const KEY_TONES = ["bg-sky-500/15 border-sky-500/50", "bg-amber-400/20 border-amber-500/50", "bg-emerald-500/15 border-emerald-500/50"];
function keyTone(key: string | null) {
  if (key === null) return "bg-background border-dashed border-foreground/30";
  const n = Number(key.match(/\d+$/)?.[0] ?? key.length);
  return KEY_TONES[(n - 1 + KEY_TONES.length) % KEY_TONES.length];
}

const recordOf = (step: Step, id: string | undefined) => (id ? step.partitions.flat().find((r) => r.id === id) : undefined);

function Producer({ step }: { step: Step }) {
  const rec = step.kind === "produce" ? recordOf(step, step.focus.records[0]) : undefined;
  const count = step.partitions.length;
  const sent = step.partitions.reduce((n, p) => n + p.length, 0);
  return (
    <section aria-label="Producer" className="border-b p-4 lg:border-r lg:border-b-0">
      <h3 className="text-sm font-heading">Producer</h3>
      {rec ? (
        <div className="mt-3 flex items-center gap-3 lg:block">
          <div className={cn("mark w-28 shrink-0 border px-2 py-1.5 text-xs leading-tight lg:w-full", keyTone(rec.key))}>
            <span className="block font-medium">{rec.key ?? "no key"}</span>
            <span className="block truncate text-muted-foreground">{rec.value}</span>
          </div>
          <ArrowRight className="size-4 shrink-0 text-viz-current lg:hidden" aria-hidden />
          <ArrowDown className="mx-auto my-1.5 hidden size-4 text-viz-current lg:block" aria-hidden />
          <p className="min-w-0 font-mono text-xs leading-5">
            {rec.key ? (
              <>
                <span className="text-muted-foreground">hash(&quot;{rec.key}&quot;) =</span> {hashKey(rec.key)}
                <br />
                <span className="text-muted-foreground">
                  {hashKey(rec.key)} % {count} =
                </span>{" "}
                <span className="font-semibold text-viz-current">P{rec.partition}</span>
              </>
            ) : (
              <>
                <span className="text-muted-foreground">no key: spread out</span>
                <br />
                <span className="text-muted-foreground">next partition =</span> <span className="font-semibold text-viz-current">P{rec.partition}</span>
              </>
            )}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          {sent ? `${sent} ${sent === 1 ? "record" : "records"} sent. ` : ""}A key picks the partition: hash(key) % {count}.
        </p>
      )}
    </section>
  );
}

/* ---------- Topic ---------- */

const CELL = "w-14 shrink-0 sm:w-[4.5rem]";

function Topic({ step, width, groupNames }: { step: Step; width: number; groupNames: string[] }) {
  return (
    <section aria-label="Topic partitions" className="min-w-0 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-heading">Topic &ldquo;events&rdquo;</h3>
        <span className="text-xs text-muted-foreground">append-only, oldest on the left</span>
      </div>
      <div className="mt-3 divide-y">
        {step.partitions.map((records, p) => (
          <Partition key={p} index={p} records={records} width={width} step={step} groupNames={groupNames} />
        ))}
      </div>
    </section>
  );
}

function Partition({ index, records, width, step, groupNames }: { index: number; records: Rec[]; width: number; step: Step; groupNames: string[] }) {
  const lit = step.focus.partitions.includes(index);
  const groups = groupNames.map((n) => step.groups.find((g) => g.name === n)).filter((g): g is Group => !!g);
  return (
    <div className={cn("relative py-3 pl-3 first:pt-0 last:pb-0", lit && "before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:bg-viz-current first:before:top-0 last:before:bottom-0")}>
      <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:gap-6">
        <div className="min-w-0 xl:flex-initial">
          <p className={cn("mb-1 text-xs font-medium", lit ? "text-viz-current" : "text-muted-foreground")}>
            Partition {index} <span className="font-normal text-muted-foreground">· {records.length} {records.length === 1 ? "record" : "records"}</span>
          </p>
          <div className="overflow-x-auto pb-1">
            <ol className="flex gap-1" aria-label={`Partition ${index}: ${records.length} records`}>
              {Array.from({ length: width }, (_, i) => {
                const r = records[i];
                if (!r) return <li key={i} className={cn(CELL, "mark h-14 border border-dashed opacity-40")} aria-hidden />;
                const hot = step.focus.records.includes(r.id);
                return (
                  <li
                    key={r.id}
                    className={cn(CELL, "mark flex h-14 flex-col justify-between border px-1.5 py-1 text-[11px] leading-tight", keyTone(r.key), hot && "ring-2 ring-viz-current")}
                  >
                    <span className="font-mono text-muted-foreground">#{r.offset}</span>
                    <span className="truncate font-medium">{r.key ?? "no key"}</span>
                    <span className="truncate text-muted-foreground">{r.value}</span>
                  </li>
                );
              })}
            </ol>
            {groups.map((g) => (
              <OffsetBar key={g.name} group={g} partition={index} width={width} length={records.length} />
            ))}
          </div>
        </div>
        {groups.length ? (
          <ul className="flex flex-wrap gap-1.5 xl:w-52 xl:shrink-0 xl:flex-col">
            {groups.map((g) => (
              <Owner key={g.name} group={g} partition={index} length={records.length} step={step} />
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

const STRIPES = "bg-[repeating-linear-gradient(45deg,var(--color-amber-500)_0_4px,transparent_4px_8px)]";

/** Under each partition, one bar per group: committed (solid), read but not committed (striped), unread (faint). */
function OffsetBar({ group, partition, width, length }: { group: Group; partition: number; width: number; length: number }) {
  const committed = group.committed[partition];
  const position = group.position[partition];
  return (
    <div className="mt-1 flex gap-1" role="img" aria-label={`Group ${group.name}: committed ${committed}, read up to ${position} of ${length}`}>
      {Array.from({ length: width }, (_, i) => (
        <span
          key={i}
          className={cn(
            CELL,
            "mark h-1.5",
            i >= length ? "bg-transparent" : i < committed ? "bg-emerald-500" : i < position ? STRIPES : "bg-muted-foreground/20",
          )}
        />
      ))}
    </div>
  );
}

/** Who in a group owns this partition, and how far behind the group is on it. */
function Owner({ group, partition, length, step }: { group: Group; partition: number; length: number; step: Step }) {
  const owner = group.consumers.find((c) => c.partitions.includes(partition))?.id;
  const rebalancing = step.kind === "rebalance" && step.focus.group === group.name;
  const lit = !!owner && step.focus.consumers.includes(owner) && step.focus.group === group.name && step.focus.partitions.includes(partition);
  const lag = length - group.committed[partition];
  return (
    <li
      className={cn(
        "flex min-w-0 items-center gap-1.5 border px-2 py-1 text-xs",
        rebalancing ? "border-dashed border-amber-500/70 bg-amber-400/10" : !owner && "border-dashed text-muted-foreground",
        lit && "ring-2 ring-viz-current",
      )}
    >
      <span className="text-muted-foreground">{group.name}</span>
      <ArrowRight className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate font-mono">{rebalancing ? "paused" : (owner ?? "unowned")}</span>
      <span className={cn("ml-auto shrink-0 pl-1 tabular-nums", lag ? "text-warning" : "text-muted-foreground")}>lag {lag}</span>
    </li>
  );
}

function Legend({ step }: { step: Step }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-3 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="mark size-2.5 border border-sky-500/50 bg-sky-500/15" />
        <span className="mark -ml-1 size-2.5 border border-amber-500/50 bg-amber-400/20" />
        <span className="mark -ml-1 size-2.5 border border-emerald-500/50 bg-emerald-500/15" /> one tone per key
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="mark size-2.5 ring-2 ring-viz-current" /> this step
      </span>
      {step.groups.length ? (
        <>
          <span className="inline-flex items-center gap-1.5">
            <span className="mark h-1.5 w-5 bg-emerald-500" /> committed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("mark h-1.5 w-5", STRIPES)} /> read, not committed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="mark h-1.5 w-5 bg-muted-foreground/20" /> not read yet
          </span>
          <span>lag = records after the committed offset</span>
        </>
      ) : null}
    </div>
  );
}

/* ---------- Groups ---------- */

function GroupCard({ group, step }: { group: Group; step: Step }) {
  const here = step.focus.group === group.name;
  const rebalancing = step.kind === "rebalance" && here;
  // A consumer that just crashed or left is still drawn for this one step, so the reader sees who went.
  const gone = (step.kind === "crash" || step.kind === "leave") && here ? step.focus.consumers.filter((id) => !group.consumers.some((c) => c.id === id)) : [];
  const lag = step.partitions.reduce((n, p, i) => n + p.length - group.committed[i], 0);
  return (
    <div className={cn("border p-3", rebalancing && "border-amber-500/60 bg-amber-400/10")}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
        <span className="font-medium">
          group &ldquo;{group.name}&rdquo;
          {rebalancing ? <span className="ml-2 font-normal text-warning">rebalancing: reading paused</span> : null}
        </span>
        <span className="text-muted-foreground tabular-nums">total lag {lag}</span>
      </p>
      {group.consumers.length || gone.length ? (
        <ul className="mt-2 space-y-1.5">
          {group.consumers.map((c) => {
            const lit = step.focus.consumers.includes(c.id) && here;
            return (
              <li key={c.id} className={cn("flex items-center justify-between gap-2 border px-2 py-1 text-xs", lit && "ring-2 ring-viz-current")}>
                <span className="font-mono">{c.id}</span>
                <span className="text-muted-foreground">
                  {c.partitions.length ? c.partitions.map((p) => `P${p}`).join(" ") : step.kind === "join" && lit ? "joining…" : "idle: no partition left"}
                </span>
              </li>
            );
          })}
          {gone.map((id) => (
            <li key={id} className="flex items-center justify-between gap-2 border border-dashed px-2 py-1 text-xs">
              <span className="font-mono text-muted-foreground line-through">{id}</span>
              <span className={step.kind === "crash" ? "text-error" : "text-muted-foreground"}>{step.kind === "crash" ? "crashed" : "left"}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">No live consumers.</p>
      )}
    </div>
  );
}
