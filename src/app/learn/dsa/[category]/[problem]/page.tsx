import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { ProblemVisualizer } from "@/components/dsa/problem-visualizer";
import { getProblemCategory, problemCategories } from "@/lib/dsa/problems/content";

// Sorting and searching have their own static folders; this covers the problem-based categories.
export function generateStaticParams() {
  return problemCategories.flatMap((c) => c.problems.map((p) => ({ category: c.slug, problem: p.slug })));
}

function find(category: string, problem: string) {
  const c = getProblemCategory(category);
  const p = c?.problems.find((x) => x.slug === problem);
  return c && p ? { c, p } : null;
}

export async function generateMetadata({ params }: PageProps<"/learn/dsa/[category]/[problem]">): Promise<Metadata> {
  const { category, problem } = await params;
  const found = find(category, problem);
  if (!found) return { title: "Problem not found" };
  const { c, p } = found;
  const title = `${p.name} visualized`;
  const description = `${p.summary} Step through the ${c.short.toLowerCase()} solution with synced pseudocode${p.brute ? ", and race it against brute force" : ""}.`;
  return { title, description, openGraph: { title, description } };
}

export default async function ProblemPage({ params }: PageProps<"/learn/dsa/[category]/[problem]">) {
  const { category, problem } = await params;
  const found = find(category, problem);
  if (!found) notFound();
  const { c, p } = found;

  return (
    <AlgorithmPage
      category={c.short}
      basePath={`/learn/dsa/${c.slug}`}
      info={p}
      siblings={c.problems}
      badges={p.brute ? [`brute force ${p.brute}`] : []}
      facts={p.brute ? [["Brute force", p.brute]] : []}
      practice={p.practice}
    >
      <ProblemVisualizer category={c.slug} slug={p.slug} />
    </AlgorithmPage>
  );
}
