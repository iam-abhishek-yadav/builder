import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { LearnTabs } from "@/components/learn-tabs";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";
import type { AlgorithmInfo } from "@/lib/dsa/types";

export const metadata: Metadata = {
  title: "DSA visualizer",
  description:
    "Watch algorithms run step by step: sorting (bubble, selection, insertion, merge, quick, heap) and searching (linear, binary), with synced pseudocode, live stats and race mode.",
};

export default function DsaHubPage() {
  return (
    <Container className="py-12">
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

      <section aria-labelledby="compare" className="pt-12">
        <h2 id="compare" className="text-xl font-semibold tracking-tight">
          Sorting at a glance
        </h2>
        <div className="mt-4 overflow-x-auto rounded-xl border">
          <ComplexityTable />
        </div>
      </section>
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

function ComplexityTable() {
  return (
    <table className="w-full text-sm">
      <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
        <tr>
          {["Algorithm", "Best", "Average", "Worst", "Space", "Stable", "In place"].map((h) => (
            <th key={h} scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y">
        {sortingAlgorithms.map((a) => (
          <tr key={a.slug}>
            <th scope="row" className="px-4 py-2.5 text-left font-medium whitespace-nowrap">
              <Link href={`/learn/dsa/sorting/${a.slug}`} className="hover:underline">
                {a.name}
              </Link>
            </th>
            {[a.complexity.best, a.complexity.average, a.complexity.worst, a.complexity.space].map((c, i) => (
              <td key={i} className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">
                {c}
              </td>
            ))}
            <td className="px-4 py-2.5">{a.stable ? "Yes" : "No"}</td>
            <td className="px-4 py-2.5">{a.inPlace ? "Yes" : "No"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
