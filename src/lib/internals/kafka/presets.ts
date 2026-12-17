import type { Action, Scenario } from "./engine";

/** Ready-made scenarios. With 3 partitions, user-1, user-2 and user-3 hash to partitions 2, 0 and 1. */
export type KafkaPreset = { id: string; name: string; teaches: string; scenario: Scenario };

const produce = (key: string | null, value: string): Action => ({ type: "produce", key, value });
const orders = [
  produce("user-1", "signed up"),
  produce("user-2", "signed up"),
  produce("user-3", "signed up"),
  produce("user-1", "added to cart"),
  produce("user-2", "logged in"),
  produce("user-1", "paid"),
];

export const kafkaPresets: KafkaPreset[] = [
  {
    id: "keys",
    name: "Keys pick the partition",
    teaches: "Records with the same key always land in the same partition, so they stay in order. Records with no key are spread out.",
    scenario: {
      partitions: 3,
      actions: [...orders, produce(null, "heartbeat"), produce(null, "heartbeat"), produce(null, "heartbeat")],
    },
  },
  {
    id: "group",
    name: "A group splits the work",
    teaches: "Within one consumer group, each partition is read by exactly one consumer. Adding a consumer triggers a rebalance.",
    scenario: {
      partitions: 3,
      actions: [
        ...orders,
        { type: "join", group: "orders", consumer: "worker-1" },
        { type: "join", group: "orders", consumer: "worker-2" },
        { type: "drain", group: "orders" },
      ],
    },
  },
  {
    id: "too-many",
    name: "More consumers than partitions",
    teaches: "Partitions cap a group's parallelism. With 3 partitions, a 4th consumer has nothing to read.",
    scenario: {
      partitions: 3,
      actions: [
        produce("user-1", "signed up"),
        produce("user-2", "signed up"),
        produce("user-3", "signed up"),
        { type: "join", group: "orders", consumer: "worker-1" },
        { type: "join", group: "orders", consumer: "worker-2" },
        { type: "join", group: "orders", consumer: "worker-3" },
        { type: "join", group: "orders", consumer: "worker-4" },
        { type: "drain", group: "orders" },
      ],
    },
  },
  {
    id: "crash",
    name: "Crash before commit",
    teaches: "A consumer that crashes before committing loses its progress, and the next owner reads those records again. That is at-least-once delivery.",
    scenario: {
      partitions: 3,
      actions: [
        ...orders,
        { type: "join", group: "orders", consumer: "worker-1" },
        { type: "join", group: "orders", consumer: "worker-2" },
        { type: "poll", group: "orders", consumer: "worker-1" },
        { type: "poll", group: "orders", consumer: "worker-1" },
        { type: "commit", group: "orders", consumer: "worker-1" },
        { type: "poll", group: "orders", consumer: "worker-1" },
        { type: "crash", group: "orders", consumer: "worker-1" },
        { type: "drain", group: "orders" },
      ],
    },
  },
  {
    id: "two-groups",
    name: "Two groups, one topic",
    teaches: "Each consumer group gets every record and keeps its own offsets. Groups are how several services read the same stream.",
    scenario: {
      partitions: 3,
      actions: [
        produce("user-1", "paid"),
        produce("user-2", "paid"),
        produce("user-3", "paid"),
        produce("user-1", "refunded"),
        { type: "join", group: "billing", consumer: "billing-1" },
        { type: "join", group: "email", consumer: "email-1" },
        { type: "join", group: "email", consumer: "email-2" },
        { type: "drain", group: "billing" },
        { type: "drain", group: "email" },
      ],
    },
  },
  {
    id: "lag",
    name: "A slow reader falls behind",
    teaches:
      "Groups read at their own pace. A slow group does not hold up a fast one; it builds lag: records written but not yet committed. Lag that keeps growing is the number to alert on.",
    scenario: {
      partitions: 3,
      actions: [
        produce("user-1", "paid"),
        produce("user-2", "paid"),
        produce("user-3", "paid"),
        { type: "join", group: "billing", consumer: "billing-1" },
        { type: "join", group: "analytics", consumer: "analytics-1" },
        { type: "drain", group: "billing" },
        { type: "poll", group: "analytics", consumer: "analytics-1" },
        { type: "commit", group: "analytics", consumer: "analytics-1" },
        produce("user-1", "refunded"),
        produce("user-2", "paid"),
        produce("user-3", "refunded"),
        { type: "drain", group: "billing" },
        { type: "poll", group: "analytics", consumer: "analytics-1" },
        { type: "commit", group: "analytics", consumer: "analytics-1" },
      ],
    },
  },
];

export const defaultKafkaPreset = kafkaPresets[0];
