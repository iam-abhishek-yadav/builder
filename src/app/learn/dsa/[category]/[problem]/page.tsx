import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { ProblemVisualizer } from "@/components/dsa/problem-visualizer";
import { getProblemCategory, problemCategories } from "@/lib/dsa/problems/content";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";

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
  if (!found) return notFoundMetadata("Problem not found");
  const { c, p } = found;
  const technique = p.technique ?? c.technique;
  const lcName = p.practice?.label; // "LeetCode 167"
  return pageMetadata({
    // Matches how people search: problem name, LeetCode number, technique, "step by step".
    title: [
      `${p.name}${lcName ? ` (${lcName})` : ""}: ${technique} Explained Step by Step`,
      `${p.name}${lcName ? ` (${lcName})` : ""}: ${technique} Visualized`,
      `${p.name}${lcName ? ` (${lcName})` : ""} Visualized`,
      `${p.name} Visualized`,
    ],
    socialTitle: `${p.name}, visualized`,
    description: `${p.summary} Watch the ${technique.toLowerCase()} solution run step by step with synced pseudocode, ${p.complexity.average} time${p.brute ? `, and race it against the ${p.brute} brute force` : ""}.`,
    path: `/learn/dsa/${c.slug}/${p.slug}`,
  });
}

export default async function ProblemPage({ params }: PageProps<"/learn/dsa/[category]/[problem]">) {
  const { category, problem } = await params;
  const found = find(category, problem);
  if (!found) notFound();
  const { c, p } = found;

  return (
    <AlgorithmPage
      category={c.short}
      technique={p.technique ?? c.technique}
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
