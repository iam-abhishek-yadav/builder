import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { TableSkeleton } from "@/components/page-skeletons";
import { StudioNav } from "@/components/studio-nav";
import { requireAdmin } from "@/lib/admin";
import { getWeeklyMetrics, returnRate, type WeekMetrics } from "@/lib/metrics/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Metrics · Studio", robots: { index: false } };

const weekFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const pct = (v: number | null) => (v === null ? "–" : `${Math.round(v * 100)}%`);

export default function StudioMetricsPage() {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div className="space-y-2">
          <Eyebrow>Studio</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight">Metrics</h1>
          <p className="text-muted-foreground">
            Weekly usage. Weeks run Monday to Sunday (UTC), so this week is still in progress.
          </p>
        </div>
        <StudioNav active="metrics" />
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <MetricsReport />
      </Suspense>
    </Container>
  );
}

async function MetricsReport() {
  await connection();
  await requireAdmin();
  const weeks = await getWeeklyMetrics(9);
  const [thisWeek, lastWeek, weekBefore] = weeks;
  const rate = (w: WeekMetrics, prev: WeekMetrics | undefined, users: boolean) =>
    prev ? returnRate(users ? w.returningUsers : w.returningVisitors, users ? prev.activeUsers : prev.activeVisitors) : null;

  const cards: { label: string; hint: string; now: string; before: string; delta?: number }[] = [
    {
      label: "Weekly active users",
      hint: "Signed in and did something",
      now: String(thisWeek.activeUsers),
      before: String(lastWeek.activeUsers),
      delta: thisWeek.activeUsers - lastWeek.activeUsers,
    },
    {
      label: "Return rate",
      hint: "Last week's active users who came back",
      now: pct(rate(thisWeek, lastWeek, true)),
      before: pct(rate(lastWeek, weekBefore, true)),
    },
    {
      label: "Sign-ups",
      hint: "New accounts",
      now: String(thisWeek.signUps),
      before: String(lastWeek.signUps),
      delta: thisWeek.signUps - lastWeek.signUps,
    },
    {
      label: "Weekly visitors",
      hint: "Including people not signed in",
      now: String(thisWeek.activeVisitors),
      before: String(lastWeek.activeVisitors),
      delta: thisWeek.activeVisitors - lastWeek.activeVisitors,
    },
  ];

  return (
    <div className="mt-6 space-y-10">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="space-y-2 rounded-xl border p-5">
            <dt className="text-sm font-medium">{c.label}</dt>
            <dd className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold tabular-nums">{c.now}</span>
              {c.delta !== undefined && c.delta !== 0 ? (
                <span className={cn("text-sm tabular-nums", c.delta > 0 ? "text-brand" : "text-muted-foreground")}>
                  {c.delta > 0 ? `+${c.delta}` : c.delta}
                </span>
              ) : null}
            </dd>
            <dd className="text-xs text-muted-foreground">
              Last week: <span className="tabular-nums">{c.before}</span> · {c.hint}
            </dd>
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">By week</h2>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left font-mono text-xs tracking-wider text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Week of</th>
                <th className="px-4 py-3 font-medium">Active users</th>
                <th className="px-4 py-3 font-medium">Return rate</th>
                <th className="px-4 py-3 font-medium">Visitors</th>
                <th className="px-4 py-3 font-medium">Visitor return</th>
                <th className="px-4 py-3 font-medium">Sign-ups</th>
                <th className="px-4 py-3 font-medium">Practice done</th>
                <th className="px-4 py-3 font-medium">Review days</th>
                <th className="px-4 py-3 font-medium">Articles read</th>
                <th className="px-4 py-3 font-medium">Jobs opened</th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {weeks.map((w, i) => (
                <tr key={w.week.toISOString()} className="hover:bg-muted/30">
                  <td className="px-4 py-3 whitespace-nowrap">
                    {weekFormat.format(w.week)}
                    {i === 0 ? <span className="ml-2 text-xs text-muted-foreground">(so far)</span> : null}
                  </td>
                  <td className="px-4 py-3">{w.activeUsers}</td>
                  <td className="px-4 py-3">{pct(rate(w, weeks[i + 1], true))}</td>
                  <td className="px-4 py-3">{w.activeVisitors}</td>
                  <td className="px-4 py-3">{pct(rate(w, weeks[i + 1], false))}</td>
                  <td className="px-4 py-3">{w.signUps}</td>
                  <td className="px-4 py-3">{w.practiceDone}</td>
                  <td className="px-4 py-3">{w.reviewDays}</td>
                  <td className="px-4 py-3">{w.articlesRead}</td>
                  <td className="px-4 py-3">{w.jobsOpened}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Counted events: practice problem solved, a day with daily-review answers, article read (15 seconds on the page), job page opened, sign-up.
          Return rate is the share of the previous week&apos;s active people who were active again.
        </p>
      </section>
    </div>
  );
}
