import { kafkaArt } from "@/lib/internals/og";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Kafka visualizer: partitions, offsets and consumer groups, on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return brandOgImage({
    eyebrow: "How it works",
    title: "Kafka, step by step",
    subtitle: "Keys, partitions, consumer groups, and what a crash replays.",
    facts: ["partitions", "offsets", "consumer groups", "rebalance", "at-least-once"],
    art: kafkaArt,
  });
}
