import type { Metadata } from "next";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { PlanForm } from "@/components/plan/plan-form";
import { PlanView } from "@/components/plan/plan-view";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays, MAX_PLAN_DAYS, MINUTES_PER_DAY } from "@/lib/plan/build";
import { getPlanView } from "@/lib/plan/queries";
import { DAILY_GOAL, isoDay } from "@/lib/review/srs";
import { tracks } from "@/lib/review/tracks";
import { requireUser } from "@/lib/session";
import { getStage, stages } from "@/lib/stage";

export const metadata: Metadata = { title: "Study plan", robots: { index: false } };

export default function PlanPage() {
  return (
    <Container narrow className="py-12">
      <header className="space-y-2 border-b pb-8">
        <Eyebrow>Study plan</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight">A plan back from your interview date</h1>
        <p className="text-pretty text-muted-foreground">
          Tell us when, and we&apos;ll lay out each day from the articles, explainers and problems here. Weak topics come first, and a
          missed day just spreads over the days left.
        </p>
      </header>
      <div className="mt-8">
        <Suspense fallback={<PlanSkeleton />}>
          <Plan />
        </Suspense>
      </div>
    </Container>
  );
}

async function Plan() {
  const me = await requireUser("/plan");
  const [view, cookieStage] = await Promise.all([getPlanView(me.id), getStage()]);
  const today = isoDay(new Date());

  const form = {
    tracks: tracks.map((t) => ({ value: t.slug, label: t.name })),
    stages: stages.map((s) => ({ value: s.key, label: s.label })),
    minutes: MINUTES_PER_DAY,
    minDate: addDays(today, 1),
    maxDate: addDays(today, MAX_PLAN_DAYS),
    initial: view
      ? { track: view.plan.track, stage: view.plan.stage, goalDate: view.plan.goalDate, minutesPerDay: view.plan.minutesPerDay }
      : { track: "backend", stage: cookieStage ?? "entry", goalDate: addDays(today, 30), minutesPerDay: 60 },
  };

  if (!view) return <PlanForm {...form} />;

  const goal = new Date(`${view.plan.goalDate}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <PlanView
      header={{
        trackName: view.track.name,
        stageLabel: stages.find((s) => s.key === view.plan.stage)?.label ?? "",
        goalLabel: `interview ${goal}`,
      }}
      today={view.today}
      startDay={view.startDay}
      goalDate={view.plan.goalDate}
      todayTasks={view.todayTasks}
      past={view.past}
      skills={view.skills}
      upcoming={view.upcoming}
      dropped={view.dropped}
      uncovered={view.uncovered}
      reviewAnswered={view.reviewAnswered}
      reviewGoal={DAILY_GOAL}
      daysLeft={view.daysLeft}
      minutesPerDay={view.plan.minutesPerDay}
      form={form}
    />
  );
}

function PlanSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <Skeleton className="h-12 w-48 rounded-lg" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
