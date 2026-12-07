import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { LearnTabs } from "@/components/learn-tabs";
import { mazeAlgorithms } from "@/lib/dsa/maze/content";
import { pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { problemCategories } from "@/lib/dsa/problems/content";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";
import type { AlgorithmInfo } from "@/lib/dsa/types";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbs } from "@/lib/seo/schema";

export const metadata: Metadata = pageMetadata({
  title: "DSA Visualizer: Pathfinding, Graphs, Sorting & DP Step by Step",
  socialTitle: "DSA visualizer",
  description:
    "Interactive algorithm visualizer. Race A*, Dijkstra and BFS on mazes you draw, and step through graphs, sorting, DP and backtracking with synced pseudocode.",
  path: "/learn/dsa",
});

export default function DsaHubPage() {
  return (
    <Container className="py-12">
      <JsonLd
        data={breadcrumbs([
          ["Learn", "/learn"],
          ["DSA visualizer", "/learn/dsa"],
        ])}
      />
      <LearnTabs active="/learn/dsa" />
      <header className="mt-8 max-w-2xl space-y-2 border-b pb-8">
        <Eyebrow>DSA visualizer</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">See algorithms think</h1>
        <p className="text-muted-foreground">
          Step through classic algorithms one comparison at a time. Every step highlights the line of pseudocode that
          runs, so you can connect the code to what happens in memory.
        </p>
      </header>

      <section aria-labelledby="sorting" className="pt-8">
        <h2 id="sorting" className="text-xl font-semibold tracking-tight">
          Sorting
        </h2>
        <AlgorithmCards basePath="/learn/dsa/sorting" algorithms={sortingAlgorithms} />
      </section>

      <section aria-labelledby="searching" className="pt-12">
        <h2 id="searching" className="text-xl font-semibold tracking-tight">
          Searching
        </h2>
        <AlgorithmCards basePath="/learn/dsa/searching" algorithms={searchingAlgorithms} />
      </section>

      <section aria-labelledby="pathfinding" className="pt-12">
        <h2 id="pathfinding" className="text-xl font-semibold tracking-tight">
          Pathfinding
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Draw walls and mud, drag the start and goal, generate a maze, then race two algorithms on the same grid.
        </p>
        <AlgorithmCards basePath="/learn/dsa/pathfinding" algorithms={pathfindingAlgorithms} />
      </section>

      <section aria-labelledby="maze-generation" className="pt-12">
        <h2 id="maze-generation" className="text-xl font-semibold tracking-tight">
          Maze generation
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Watch DFS, Prim&apos;s and Kruskal&apos;s build mazes, compare their textures on the same seed, then solve the result in the pathfinder.
        </p>
        <AlgorithmCards basePath="/learn/dsa/maze-generation" algorithms={mazeAlgorithms} />
      </section>

      {problemCategories.map((c) => (
        <section key={c.slug} aria-labelledby={c.slug} className="pt-12">
          <h2 id={c.slug} className="text-xl font-semibold tracking-tight">
            {c.name}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{c.intro}</p>
          <AlgorithmCards basePath={`/learn/dsa/${c.slug}`} algorithms={c.problems} />
        </section>
      ))}
    </Container>
  );
}

function AlgorithmCards({ basePath, algorithms }: { basePath: string; algorithms: AlgorithmInfo[] }) {
  return (
    <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {algorithms.map((a) => (
        <li key={a.slug}>
          <Link
            href={`${basePath}/${a.slug}`}
            className="group flex h-full flex-col rounded-xl border p-5 transition-colors hover:border-foreground/30"
          >
            <span className="flex items-center justify-between gap-2 font-medium">
              {a.name}
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
            <span className="mt-2 flex-1 text-sm text-pretty text-muted-foreground">{a.summary}</span>
            <span className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
              <span>avg {a.complexity.average}</span>
              <span>worst {a.complexity.worst}</span>
              <span>space {a.complexity.space}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
