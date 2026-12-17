/**
 * A small Kafka simulator: one topic, a few partitions, producers, and consumer groups.
 * A scenario is a list of actions. `simulate` turns it into steps, each a full snapshot plus a
 * sentence saying what happened, so the player can scrub back and forth freely.
 *
 * It models what the explainer teaches, not every Kafka detail: keyed partitioning, append-only
 * logs with offsets, range assignment within a group, rebalances, and committed offsets
 * (so a crash before a commit replays records).
 */

export type Action =
  | { type: "produce"; key: string | null; value: string }
  | { type: "join"; group: string; consumer: string }
  | { type: "leave"; group: string; consumer: string }
  | { type: "crash"; group: string; consumer: string }
  /** The consumer reads and processes its next record, if any. */
  | { type: "poll"; group: string; consumer: string }
  /** The consumer commits how far it has read on each of its partitions. */
  | { type: "commit"; group: string; consumer: string }
  /** Every live consumer in the group polls and commits until the group has read everything. */
  | { type: "drain"; group: string };

export type Scenario = { partitions: number; actions: Action[] };

export type Rec = { id: string; key: string | null; value: string; partition: number; offset: number };

export type Consumer = { id: string; partitions: number[] };

export type Group = {
  name: string;
  consumers: Consumer[];
  /** Next offset to read, per partition. Rewinds to `committed` on a rebalance. */
  position: number[];
  /** The offset the group has committed, per partition: where a new owner starts. */
  committed: number[];
};

export type Processed = { group: string; consumer: string; record: Rec; duplicate: boolean };

export type Kind = "start" | "produce" | "join" | "leave" | "crash" | "rebalance" | "poll" | "idle" | "commit";

export type Step = {
  kind: Kind;
  message: string;
  partitions: Rec[][];
  groups: Group[];
  processed: Processed[];
  /** What to light up in this step. */
  focus: { records: string[]; consumers: string[]; partitions: number[]; group: string | null };
};

/** Deterministic string hash, shown to readers as hash(key) % partitions. */
export function hashKey(key: string) {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 1_000_003;
  return h;
}

export function partitionFor(key: string, partitions: number) {
  return hashKey(key) % partitions;
}

/** Range assignment: live consumers sorted by id, each takes a contiguous run of partitions. */
export function assign(consumerIds: string[], partitions: number): Consumer[] {
  const ids = [...consumerIds].sort();
  const base = Math.floor(partitions / Math.max(ids.length, 1));
  const extra = partitions % Math.max(ids.length, 1);
  let next = 0;
  return ids.map((id, i) => {
    const count = base + (i < extra ? 1 : 0);
    const owned = Array.from({ length: count }, (_, k) => next + k);
    next += count;
    return { id, partitions: owned };
  });
}

const list = (n: number[]) => (n.length === 0 ? "no partitions" : n.length === 1 ? `partition ${n[0]}` : `partitions ${n.slice(0, -1).join(", ")} and ${n.at(-1)}`);

export function simulate({ partitions: count, actions }: Scenario): Step[] {
  const partitions: Rec[][] = Array.from({ length: count }, () => []);
  const groups: Group[] = [];
  const processed: Processed[] = [];
  const steps: Step[] = [];
  let roundRobin = 0;
  let produced = 0;
  // Which partition each consumer reads next, so a consumer with two partitions alternates.
  const cursor = new Map<string, number>();

  const snapshot = (kind: Kind, message: string, focus: Partial<Step["focus"]> = {}) =>
    steps.push({
      kind,
      message,
      partitions: partitions.map((p) => p.map((r) => ({ ...r }))),
      groups: groups.map((g) => ({ ...g, consumers: g.consumers.map((c) => ({ ...c, partitions: [...c.partitions] })), position: [...g.position], committed: [...g.committed] })),
      processed: processed.map((p) => ({ ...p })),
      focus: { records: [], consumers: [], partitions: [], group: null, ...focus },
    });

  const group = (name: string) => {
    let g = groups.find((x) => x.name === name);
    if (!g) {
      g = { name, consumers: [], position: Array(count).fill(0), committed: Array(count).fill(0) };
      groups.push(g);
    }
    return g;
  };

  function rebalance(g: Group, why: string) {
    g.consumers = assign(
      g.consumers.map((c) => c.id),
      count,
    );
    // Uncommitted progress is lost: every partition restarts from the group's committed offset.
    const rewound = g.position.map((p, i) => p - g.committed[i]).reduce((a, b) => a + b, 0);
    g.position = [...g.committed];
    const plan = g.consumers.map((c) => `${c.id} gets ${list(c.partitions)}`).join("; ");
    const idle = g.consumers.filter((c) => c.partitions.length === 0).map((c) => c.id);
    snapshot(
      "rebalance",
      `Rebalance in group "${g.name}" (${why}). Everyone in the group pauses while partitions are handed out again: ${plan || "nobody is left to read"}.` +
        (idle.length ? ` ${idle.join(" and ")} ${idle.length > 1 ? "are" : "is"} idle: a partition is read by at most one consumer in a group.` : "") +
        (rewound ? ` ${rewound} read but uncommitted ${rewound > 1 ? "records go" : "record goes"} back to be read again.` : " Each partition resumes from the group's committed offset."),
      { consumers: g.consumers.map((c) => c.id), group: g.name },
    );
  }

  function poll(g: Group, consumerId: string): boolean {
    const c = g.consumers.find((x) => x.id === consumerId);
    if (!c) return false;
    const owned = c.partitions;
    const start = cursor.get(`${g.name}/${c.id}`) ?? 0;
    for (let k = 0; k < owned.length; k++) {
      const p = owned[(start + k) % owned.length];
      const rec = partitions[p][g.position[p]];
      if (!rec) continue;
      cursor.set(`${g.name}/${c.id}`, (start + k + 1) % owned.length);
      g.position[p] += 1;
      const duplicate = processed.some((x) => x.group === g.name && x.record.id === rec.id);
      processed.push({ group: g.name, consumer: c.id, record: rec, duplicate });
      snapshot(
        "poll",
        `${c.id} reads partition ${p}, offset ${rec.offset}: ${rec.key ? `"${rec.key}" ` : ""}${rec.value}.` +
          (duplicate ? " This record was already processed once in this group: at-least-once delivery means your handler must cope with seeing it again." : ` Its position on partition ${p} moves to ${g.position[p]}; nothing is committed yet.`),
        { records: [rec.id], consumers: [c.id], partitions: [p], group: g.name },
      );
      return true;
    }
    snapshot("idle", `${c.id} polls and gets nothing: ${owned.length ? `it has read everything on ${list(owned)}` : "it owns no partitions"}.`, {
      consumers: [c.id],
      group: g.name,
    });
    return false;
  }

  /** Lag: records in the log after the group's committed offset, summed over partitions. */
  const lagNote = (g: Group) => {
    const lag = partitions.reduce((n, p, i) => n + p.length - g.committed[i], 0);
    return lag ? ` Group "${g.name}" now lags by ${lag} ${lag === 1 ? "record" : "records"}.` : ` Group "${g.name}" has caught up: lag 0.`;
  };

  function commit(g: Group, consumerId: string) {
    const c = g.consumers.find((x) => x.id === consumerId);
    if (!c) return;
    const moved = c.partitions.filter((p) => g.committed[p] !== g.position[p]);
    for (const p of c.partitions) g.committed[p] = g.position[p];
    snapshot(
      "commit",
      (moved.length
        ? `${c.id} commits: ${moved.map((p) => `partition ${p} at offset ${g.committed[p]}`).join(", ")}. A commit stores the offset of the next record to read, so if ${c.id} dies now, the next owner starts there and nothing before it is read again.`
        : `${c.id} commits, but it has read nothing new since its last commit.`) + lagNote(g),
      { consumers: [c.id], partitions: moved, group: g.name },
    );
  }

  snapshot("start", `An empty topic with ${count} ${count === 1 ? "partition" : "partitions"}. Each partition is an append-only log: records are added at the end and keep their offset forever.`);

  for (const a of actions) {
    switch (a.type) {
      case "produce": {
        const p = a.key === null ? roundRobin++ % count : partitionFor(a.key, count);
        const rec: Rec = { id: `r${produced++}`, key: a.key, value: a.value, partition: p, offset: partitions[p].length };
        partitions[p].push(rec);
        snapshot(
          "produce",
          a.key === null
            ? `A producer sends "${a.value}" with no key, so any partition will do. It goes to partition ${p}, offset ${rec.offset}. (This simulator takes turns; real clients fill a batch for one partition before moving on.)`
            : `A producer sends "${a.value}" with key "${a.key}". hash("${a.key}") % ${count} = ${p}, so it is appended to partition ${p} at offset ${rec.offset}.` +
                (partitions[p].some((r) => r.key === a.key && r.id !== rec.id) ? ` Every record with this key lands here, which keeps them in order.` : ""),
          { records: [rec.id], partitions: [p] },
        );
        break;
      }
      case "join": {
        const g = group(a.group);
        g.consumers.push({ id: a.consumer, partitions: [] });
        snapshot("join", `${a.consumer} joins consumer group "${a.group}".`, { consumers: [a.consumer], group: a.group });
        rebalance(g, `${a.consumer} joined`);
        break;
      }
      case "leave":
      case "crash": {
        const g = group(a.group);
        const c = g.consumers.find((x) => x.id === a.consumer);
        if (!c) break;
        const lost = c.partitions.reduce((n, p) => n + g.position[p] - g.committed[p], 0);
        if (a.type === "leave") commit(g, a.consumer);
        g.consumers = g.consumers.filter((x) => x.id !== a.consumer);
        snapshot(
          a.type,
          a.type === "leave"
            ? `${a.consumer} shuts down cleanly after committing, and leaves the group.`
            : `${a.consumer} crashes${lost ? ` after processing ${lost} ${lost > 1 ? "records" : "record"} it never committed` : ""}. The group notices when its heartbeats stop.`,
          { consumers: [a.consumer], group: a.group },
        );
        rebalance(g, `${a.consumer} ${a.type === "leave" ? "left" : "is gone"}`);
        break;
      }
      case "poll":
        poll(group(a.group), a.consumer);
        break;
      case "commit":
        commit(group(a.group), a.consumer);
        break;
      case "drain": {
        const g = group(a.group);
        for (let guard = 0; guard < 200; guard++) {
          let any = false;
          for (const c of g.consumers) {
            const before = g.position.reduce((x, y) => x + y, 0);
            if (c.partitions.some((p) => partitions[p].length > g.position[p])) {
              poll(g, c.id);
              any = g.position.reduce((x, y) => x + y, 0) > before || any;
            }
          }
          if (!any) break;
        }
        for (const c of g.consumers) if (c.partitions.some((p) => g.committed[p] !== g.position[p])) commit(g, c.id);
        break;
      }
    }
  }

  return steps;
}
