/**
 * "Predict the next step" for the Kafka explainer. Pure and client-safe. Three kinds of question,
 * each answerable from what is on screen:
 *
 *  - A keyed record whose key already sits in a partition: which partition does it land in?
 *  - A consumer polls: which offset does it read?
 *  - A rebalance: which partitions does a consumer get? (range assignment)
 */

import type { Step } from "@/lib/internals/kafka/engine";
import { rotate, spread } from "./shared";
import type { PredictPuzzle } from "./types";

const list = (ps: number[]) => (ps.length ? ps.map((p) => `P${p}`).join(" + ") : "nothing (idle)");

export function kafkaPuzzle(steps: Step[], k: number): PredictPuzzle | null {
  const cur = steps[k];
  const next = steps[k + 1];
  if (!cur || !next) return null;
  const count = cur.partitions.length;

  if (next.kind === "produce") {
    const rec = next.partitions.flat().find((r) => r.id === next.focus.records[0]);
    if (!rec?.key || count < 2) return null;
    // Only when the key is already on screen, so the answer can be worked out.
    if (!cur.partitions.flat().some((r) => r.key === rec.key)) return null;
    return {
      prompt: `A producer sends "${rec.value}" with key "${rec.key}". Which partition does it land in?`,
      options: Array.from({ length: count }, (_, p) => ({ value: String(p), label: `Partition ${p}` })),
      answer: String(rec.partition),
      explanation: next.message,
    };
  }

  if (next.kind === "poll") {
    const done = next.processed.at(-1);
    if (!done) return null;
    const g = cur.groups.find((x) => x.name === done.group);
    const p = done.record.partition;
    if (!g) return null;
    const offsets = new Set([done.record.offset, g.committed[p], g.committed[p] + 1, done.record.offset + 1, cur.partitions[p].length]);
    const options = [done.record.offset, ...[...offsets].filter((o) => o !== done.record.offset && o >= 0)].slice(0, 4);
    if (options.length < 2) return null;
    return {
      prompt: `${done.consumer} polls partition ${p}. Which offset does it read?`,
      options: rotate(
        options.map((o) => ({ value: String(o), label: `Offset ${o}` })),
        `${k}:${done.record.offset}`,
      ),
      answer: String(done.record.offset),
      explanation: next.message,
    };
  }

  if (next.kind === "rebalance") {
    const g = next.groups.find((x) => x.name === next.focus.group);
    if (!g || g.consumers.length < 2 || count < 2) return null;
    const c = g.consumers[g.consumers.length - 1];
    const answer = list(c.partitions);
    const wrong = new Set<string>([...g.consumers.filter((x) => x !== c).map((x) => list(x.partitions)), list(Array.from({ length: count }, (_, i) => i)), list([])]);
    wrong.delete(answer);
    const options = [answer, ...[...wrong].slice(0, 3)];
    return {
      prompt: `Group "${g.name}" rebalances with ${g.consumers.map((x) => x.id).join(", ")} over ${count} partitions. Which partitions does ${c.id} get?`,
      options: rotate(
        options.map((v) => ({ value: v, label: v })),
        `${k}:${answer}`,
      ),
      answer,
      explanation: next.message,
    };
  }
  return null;
}

export function kafkaCheckpoints(steps: Step[]): number[] {
  return spread(steps.length - 1, (k) => kafkaPuzzle(steps, k) !== null, { spacing: 2, max: 6 });
}

/** A short text picture of the topic and groups at a step, for the review page. */
export function describeKafka(s: Step) {
  const rows = s.partitions.map((recs, p) => ({
    label: `Partition ${p}`,
    value: recs.length ? recs.map((r) => `${r.offset}:${r.key ?? "—"}`).join("  ") : "empty",
  }));
  for (const g of s.groups) {
    rows.push({
      label: `Group "${g.name}"`,
      value: `${g.consumers.map((c) => `${c.id} → ${list(c.partitions)}`).join("; ") || "no consumers"} · committed ${g.committed.join("/")} · position ${g.position.join("/")}`,
    });
  }
  return rows;
}
