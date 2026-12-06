import Link from "next/link";
import { problemAnchor, visualizerFor } from "@/lib/dsa/sheet-links";
import type { Difficulty } from "@/db/schema/practice";
import { getSheetProblemIndex } from "@/lib/practice/queries";
import { cn } from "@/lib/utils";

const LIMIT = 8;

const difficultyDot = {
  easy: "bg-emerald-500",
  medium: "bg-amber-500",
  hard: "bg-rose-500",
} satisfies Record<Difficulty, string>;

/** Sheet problems that this visualizer solves (exact) or teaches the technique for. */
export async function PracticeInSheets({ path }: { path: string }) {
  const sheets = await getSheetProblemIndex();

  // One entry per problem, listing every sheet that has it; first sheet wins the link.
  const found = new Map<string, { key: string; title: string; difficulty: Difficulty; exact: boolean; sheets: { slug: string; title: string }[] }>();
  for (const s of sheets) {
    for (const p of s.problems) {
      const viz = visualizerFor(p.key);
      if (!viz || viz.path !== path) continue;
      const hit = found.get(p.key);
      if (hit) {
        if (!hit.sheets.some((x) => x.slug === s.slug)) hit.sheets.push({ slug: s.slug, title: s.title });
      } else {
        found.set(p.key, { key: p.key, title: p.title, difficulty: p.difficulty, exact: viz.exact, sheets: [{ slug: s.slug, title: s.title }] });
      }
    }
  }
  const items = [...found.values()].sort((a, b) => Number(b.exact) - Number(a.exact)).slice(0, LIMIT);
  if (!items.length) return null;

  return (
    <section className="space-y-3 pt-6" aria-labelledby="practice-in-sheets">
      <h2 id="practice-in-sheets" className="text-xl font-semibold tracking-tight">
        Practice in DSA sheets
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border text-sm">
        {items.map((p) => (
          <li key={p.key}>
            <Link
              href={`/practice/${p.sheets[0].slug}#${problemAnchor(p.key)}`}
              className="flex items-start gap-2.5 px-4 py-2.5 hover:bg-muted/50"
            >
              <span
                className={cn("mt-1.5 size-2 shrink-0 rounded-full", difficultyDot[p.difficulty])}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{p.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {p.exact ? "This problem" : "Same technique"} · {p.sheets.map((s) => s.title).join(", ")}
                </span>
              </span>
              <span className="sr-only">({p.difficulty})</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
