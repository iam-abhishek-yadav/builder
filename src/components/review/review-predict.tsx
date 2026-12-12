"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";
import type { FamilyProps } from "./predict/shared";

// Each family pulls in its visualizer's engine, so load only the one a card needs.
const loading = () => <div className="h-40 animate-pulse rounded-xl bg-muted/40" aria-busy />;
const families: { match: (key: string) => boolean; Component: ComponentType<FamilyProps> }[] = [
  { match: (k) => k === "how-it-works/javascript-event-loop", Component: dynamic(() => import("./predict/event-loop"), { loading }) },
  { match: (k) => k === "how-it-works/kafka", Component: dynamic(() => import("./predict/kafka"), { loading }) },
  { match: (k) => k.startsWith("dsa/sorting/"), Component: dynamic(() => import("./predict/sorting"), { loading }) },
  { match: (k) => k.startsWith("dsa/searching/"), Component: dynamic(() => import("./predict/searching"), { loading }) },
  { match: (k) => k.startsWith("dsa/pathfinding/"), Component: dynamic(() => import("./predict/grids").then((m) => m.PathfindingReview), { loading }) },
  { match: (k) => k.startsWith("dsa/maze-generation/"), Component: dynamic(() => import("./predict/grids").then((m) => m.MazeReview), { loading }) },
  { match: (k) => k.startsWith("dsa/"), Component: dynamic(() => import("./predict/problems"), { loading }) },
];

export function ReviewPredict({
  explainerKey,
  seed,
  onAnswer,
  disabled,
}: {
  explainerKey: string;
  /** From the server, so the server and the browser build the same puzzle. */
  seed: number;
  onAnswer: (correct: boolean) => void;
  disabled?: boolean;
}) {
  const family = families.find((f) => f.match(explainerKey));
  if (!family) return <p className="text-sm text-muted-foreground">This one couldn&apos;t be built. Skip it.</p>;
  const { Component } = family;
  return (
    <div className={cn(disabled && "pointer-events-none")}>
      <Component explainerKey={explainerKey} seed={seed} onAnswer={onAnswer} />
    </div>
  );
}
