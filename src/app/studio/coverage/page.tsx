import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { TableSkeleton } from "@/components/page-skeletons";
import { StudioNav } from "@/components/studio-nav";
import { requireAdmin } from "@/lib/admin";
import { getCoverage, type SkillCoverage } from "@/lib/plan/coverage";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Coverage · Studio", robots: { index: false } };

export default function StudioCoveragePage() {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div className="space-y-2">
          <Eyebrow>Studio</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight">Coverage</h1>
          <p className="max-w-2xl text-muted-foreground">
            Published content per readiness skill. Study plans can only schedule what&apos;s here, and mastery can only measure skills
            with questions, so the red cells are what to write next.
          </p>
        </div>
        <StudioNav active="coverage" />
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <Report />
      </Suspense>
    </Container>
  );
}

const columns: { key: keyof Omit<SkillCoverage, "skill">; label: string; title: string }[] = [
  { key: "articles", label: "Articles", title: "Published articles with this skill" },
  { key: "steps", label: "Steps", title: "Core roadmap steps with this skill" },
  { key: "explainers", label: "Explainers", title: "Visualizers with predict mode" },
  { key: "problems", label: "Problems", title: "Sheet problems with this pattern" },
  { key: "questions", label: "Questions", title: "Published bank questions" },
];

async function Report() {
  await connection();
  await requireAdmin();
  const coverage = await getCoverage();

  return (
    <div className="mt-8 space-y-12">
      {coverage.tracks.map((t) => {
        const empty = t.skills.filter((s) => s.articles + s.steps + s.explainers + s.problems === 0).length;
        const unmeasured = t.skills.filter((s) => s.questions + s.problems + s.explainers === 0).length;
        return (
          <section key={t.slug} aria-labelledby={`track-${t.slug}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`track-${t.slug}`} className="text-lg font-semibold tracking-tight">
                {t.name}
              </h2>
              <p className="text-sm text-muted-foreground">
                {empty} of {t.skills.length} skills have nothing to study · {unmeasured} can&apos;t be measured yet
              </p>
            </div>
            <div className="mt-3 overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Skill
                    </th>
                    {columns.map((c) => (
                      <th key={c.key} scope="col" title={c.title} className="px-3 py-2 text-right font-medium">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {t.skills.map((s) => {
                    const nothingToStudy = s.articles + s.steps + s.explainers + s.problems === 0;
                    const cannotMeasure = s.questions + s.problems + s.explainers === 0;
                    return (
                      <tr key={s.skill}>
                        <th scope="row" className="px-3 py-2 text-left font-medium">
                          {s.skill}
                          {nothingToStudy ? (
                            <span className="ml-2 text-xs font-normal text-destructive">nothing to study</span>
                          ) : cannotMeasure ? (
                            <span className="ml-2 text-xs font-normal text-amber-600 dark:text-amber-400">no questions</span>
                          ) : null}
                        </th>
                        {columns.map((c) => (
                          <td
                            key={c.key}
                            className={cn("px-3 py-2 text-right tabular-nums", s[c.key] === 0 ? "text-muted-foreground/50" : "")}
                          >
                            {s[c.key]}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <section aria-labelledby="untagged" className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 id="untagged" className="text-lg font-semibold tracking-tight">
            Articles without skills
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Study plans skip these. Add a skill in the editor if one fits.</p>
          {coverage.untaggedArticles.length ? (
            <ul className="mt-3 space-y-1 text-sm">
              {coverage.untaggedArticles.map((a) => (
                <li key={a.id}>
                  <Link href={`/studio/${a.id}`} className="underline-offset-4 hover:underline">
                    {a.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm">All tagged.</p>
          )}
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Roadmap steps without skills</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Plans take these in roadmap order as foundations. Tag them (<code className="text-xs">- skill: Caching</code>) to schedule
            them by weakness.
          </p>
          {coverage.untaggedSteps.length ? (
            <ul className="mt-3 space-y-1 text-sm">
              {coverage.untaggedSteps.map((r) => (
                <li key={r.roadmap} className="tabular-nums">
                  {r.roadmap}: {r.count} of {r.total} core steps
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm">All tagged.</p>
          )}
        </div>
      </section>
    </div>
  );
}
