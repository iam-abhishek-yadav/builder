/**
 * A continuous-time model of one consumer group reading one topic, for the consumer lag lab.
 * Records arrive at a steady rate (optionally skewed onto partition 0 by a hot key), each
 * consumer handles a fixed number of records a second split across the partitions it owns,
 * and lag per partition is records written minus records committed. Changing the group size
 * triggers a rebalance: nobody reads for a moment.
 *
 * Pure and client-safe; fractional records are fine because only rounded numbers are shown.
 */

import { assign } from "./engine";

export const LAG_PARTITIONS = 6;
/** Every consumer stops reading this long when the group changes. */
export const REBALANCE_S = 2;
/** Share of all traffic that lands on partition 0 when one key is hot. */
export const HOT_SHARE = 0.5;

export type LagSettings = {
  /** Records produced per second, across the topic. */
  rate: number;
  consumers: number;
  /** Time the handler spends on one record, in milliseconds. */
  handlerMs: number;
  hotKey: boolean;
};

export type LagState = {
  t: number;
  /** Records waiting per partition: written but not committed. */
  lag: number[];
  /** Partitions owned by each consumer, from range assignment. */
  owners: number[][];
  /** Seconds left in the current rebalance; 0 when reading. */
  pausedFor: number;
  consumers: number;
};

export const consumerIds = (n: number) => Array.from({ length: n }, (_, i) => `c${i + 1}`);

export function ownersFor(consumers: number) {
  return assign(consumerIds(consumers), LAG_PARTITIONS).map((c) => c.partitions);
}

/** Records per second arriving on each partition. */
export function arrivals({ rate, hotKey }: Pick<LagSettings, "rate" | "hotKey">) {
  if (!hotKey) return Array(LAG_PARTITIONS).fill(rate / LAG_PARTITIONS) as number[];
  const rest = (rate * (1 - HOT_SHARE)) / (LAG_PARTITIONS - 1);
  return Array.from({ length: LAG_PARTITIONS }, (_, p) => (p === 0 ? rate * HOT_SHARE : rest));
}

export const perConsumer = (handlerMs: number) => 1000 / handlerMs;

export function initialLag(consumers: number): LagState {
  return { t: 0, lag: Array(LAG_PARTITIONS).fill(0), owners: ownersFor(consumers), pausedFor: 0, consumers };
}

/** Advance the model by dt seconds. A change in group size starts a rebalance. */
export function stepLag(s: LagState, settings: LagSettings, dt: number, burst = 0): LagState {
  const lag = [...s.lag];
  const inflow = arrivals(settings);
  for (let p = 0; p < LAG_PARTITIONS; p++) lag[p] += inflow[p] * dt + burst / LAG_PARTITIONS;

  let { owners, pausedFor } = s;
  if (settings.consumers !== s.consumers) {
    owners = ownersFor(settings.consumers);
    pausedFor = REBALANCE_S;
  }
  if (pausedFor > 0) {
    pausedFor = Math.max(0, pausedFor - dt);
  } else {
    const budget = perConsumer(settings.handlerMs) * dt;
    // Each consumer shares its time between its partitions, giving spare time to the ones with a backlog.
    for (const owned of owners) {
      let left = budget;
      const queue = [...owned].sort((a, b) => lag[a] - lag[b]);
      queue.forEach((p, i) => {
        const take = Math.min(lag[p], left / (queue.length - i));
        lag[p] -= take;
        left -= take;
      });
    }
  }
  return { t: s.t + dt, lag, owners, pausedFor, consumers: settings.consumers };
}

export type LagVerdict = { tone: "ok" | "catching-up" | "behind" | "paused"; text: string };

/** In words: is the group keeping up, and what would fix it? */
export function lagVerdict(s: LagState, settings: LagSettings): LagVerdict {
  const total = s.lag.reduce((a, b) => a + b, 0);
  if (s.pausedFor > 0)
    return {
      tone: "paused",
      text: `Rebalancing: the group changed, so every consumer stops reading while partitions are handed out again. Records keep arriving, so lag jumps.`,
    };
  const cap = perConsumer(settings.handlerMs);
  const inflow = arrivals(settings);
  const load = s.owners.map((owned) => owned.reduce((n, p) => n + inflow[p], 0));
  const growth = load.reduce((n, l) => n + Math.max(0, l - cap), 0);
  const fmt = (n: number) => (n >= 10 ? Math.round(n).toString() : n.toFixed(1));

  if (growth > 0.05) {
    const idle = settings.consumers - LAG_PARTITIONS;
    const hotOwner = s.owners.findIndex((o) => o.includes(0));
    const hotStuck = settings.hotKey && s.owners[hotOwner]?.length === 1 && load[hotOwner] > cap;
    const fix = hotStuck
      ? `Partition 0 gets half of all traffic, and only one consumer can read a partition. More consumers will not help: spread that key, or make the handler faster.`
      : settings.consumers >= LAG_PARTITIONS
        ? `Every partition already has its own consumer${idle > 0 ? `, and ${idle} ${idle === 1 ? "consumer sits" : "consumers sit"} idle` : ""}. Make the handler faster or add partitions.`
        : `Add consumers (up to ${LAG_PARTITIONS}, one per partition) or make the handler faster.`;
    return { tone: "behind", text: `Falling behind by about ${fmt(growth)} records a second, so lag grows without limit. ${fix}` };
  }
  if (total >= 1) {
    const spare = load.reduce((n, l, i) => n + (s.owners[i].some((p) => s.lag[p] >= 1) ? Math.max(0, cap - l) : 0), 0);
    const secs = spare > 0 ? Math.ceil(total / spare) : null;
    return {
      tone: "catching-up",
      text: `Catching up: the group reads faster than records arrive${secs ? `, so the backlog clears in about ${secs} s` : ""}.`,
    };
  }
  return { tone: "ok", text: "Keeping up: each record is read soon after it is written, so lag stays near zero." };
}
