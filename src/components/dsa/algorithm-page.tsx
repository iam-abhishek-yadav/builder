import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { Badge } from "@/components/ui/badge";
import type { AlgorithmInfo } from "@/lib/dsa/types";
import { breadcrumbs, learningResource } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/json-ld";
import { WasThisUseful } from "@/components/feedback/was-this-useful";
import { QuestionSet } from "@/components/questions/question-set";
import { PracticeInSheets } from "./practice-in-sheets";

/**
 * Layout for one algorithm: header, the visualizer (children), explanation, complexity table and
 * previous/next links within its category.
 */
export function AlgorithmPage({
  category,
  technique,
  basePath,
  info,
  siblings,
  badges,
  facts,
  practice,
  children,
}: {
  category: string;
  /** Technique the page teaches, for structured data, e.g. "Sliding Window". */
  technique: string;
  /** e.g. /learn/dsa/sorting */
  basePath: string;
  info: AlgorithmInfo;
  siblings: { slug: string; name: string }[];
  badges: string[];
  /** Extra rows for the complexity table, after the four time/space rows. */
  facts: [string, string][];
  /** External practice link, e.g. the LeetCode problem. */
  practice?: { label: string; href: string };
  children: React.ReactNode;
}) {
  const i = siblings.findIndex((s) => s.slug === info.slug);
  const prev = siblings[i - 1];
  const next = siblings[i + 1];
  const path = `${basePath}/${info.slug}`;
  const rows: [string, string][] = [
    ["Best time", info.complexity.best],
    ["Average time", info.complexity.average],
    ["Worst time", info.complexity.worst],
    ["Extra space", info.complexity.space],
    ...facts,
  ];

  return (
    <Container className="py-12">
      <JsonLd
        data={[
          learningResource({
            name: `${info.name} visualizer`,
            description: info.summary,
            path,
            resourceType: "Interactive visualization",
            teaches: [info.name, technique],
            about: [technique, "Algorithms", "Data structures"],
            level: "Intermediate",
            extra: practice ? { isBasedOn: practice.href } : undefined,
          }),
          breadcrumbs([
            ["Learn", "/learn"],
            ["DSA visualizer", "/learn/dsa"],
            [info.name, path],
          ]),
        ]}
      />
      <Link href="/learn/dsa" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All algorithms
      </Link>

      <header className="mt-8 max-w-3xl space-y-3">
        <Eyebrow>{category}</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{info.name}</h1>
        <p className="text-lg text-pretty text-muted-foreground">{info.summary}</p>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary" className="font-mono text-xs font-normal">
            avg {info.complexity.average}
          </Badge>
          <Badge variant="secondary" className="font-mono text-xs font-normal">
            space {info.complexity.space}
          </Badge>
          {badges.map((b) => (
            <Badge key={b} variant="secondary" className="text-xs font-normal">
              {b}
            </Badge>
          ))}
          {practice ? (
            <a
              href={practice.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-5 items-center gap-0.5 rounded-4xl border px-2 text-xs hover:border-foreground/40"
            >
              Practise on {practice.label} <ArrowUpRight className="size-3" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : null}
        </div>
      </header>

      <div className="mt-8">{children}</div>

      <div className="mt-14 grid gap-12 border-t pt-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="max-w-3xl space-y-8">
          <section className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight">How it works</h2>
            {info.howItWorks.map((p, k) => (
              <p key={k} className="leading-7 text-pretty">
                {p}
              </p>
            ))}
          </section>
          <section className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight">When to use it</h2>
            <ul className="list-disc space-y-1.5 pl-5 leading-7">
              {info.whenToUse.map((w, k) => (
                <li key={k}>{w}</li>
              ))}
            </ul>
          </section>
        </article>

        <aside className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">Complexity</h2>
          <table className="w-full overflow-hidden rounded-xl border text-sm">
            <tbody className="divide-y">
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-muted-foreground">
                    {k}
                  </th>
                  <td className="px-4 py-2.5 text-right font-mono text-xs">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Suspense fallback={null}>
            <PracticeInSheets path={path} />
          </Suspense>
        </aside>
      </div>

      <div className="max-w-3xl">
        <Suspense fallback={null}>
          <QuestionSet targetType="explainer" targetKey={path.replace(/^\/learn\//, "")} />
        </Suspense>
      </div>
      <WasThisUseful path={path} kind="dsa" />

      <nav aria-label={`More ${category.toLowerCase()} algorithms`} className="mt-8 grid gap-4 sm:grid-cols-2">
        {prev ? (
          <Link href={`${basePath}/${prev.slug}`} className="rounded-xl border p-4 hover:border-foreground/30">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowLeft className="size-3" /> Previous
            </span>
            <span className="mt-1 block font-medium">{prev.name}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`${basePath}/${next.slug}`} className="rounded-xl border p-4 text-right hover:border-foreground/30">
            <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
              Next <ArrowRight className="size-3" />
            </span>
            <span className="mt-1 block font-medium">{next.name}</span>
          </Link>
        ) : null}
      </nav>
    </Container>
  );
}
