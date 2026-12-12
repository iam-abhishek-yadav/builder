"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition, type ComponentProps } from "react";
import { Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlanDay } from "@/lib/plan/build";
import { kindIcon, kindLabel, ProgressStrip, SkillMap, WeekTimeline, type SkillRow, type TimelineDay } from "./plan-overview";
import { deletePlan, setTaskDone } from "@/lib/plan/actions";
import type { PlanTaskView } from "@/lib/plan/queries";
import { cn } from "@/lib/utils";
import { PlanForm } from "./plan-form";


const listOf = (items: string[]) =>
  items.length <= 3 ? new Intl.ListFormat("en", { type: "conjunction" }).format(items) : `${items.slice(0, 3).join(", ")} and ${items.length - 3} more`;

export function PlanView({
  header,
  today,
  startDay,
  goalDate,
  todayTasks,
  past,
  skills,
  upcoming,
  dropped,
  uncovered,
  reviewAnswered,
  reviewGoal,
  daysLeft,
  minutesPerDay,
  form,
}: {
  header: { trackName: string; stageLabel: string; goalLabel: string };
  today: string;
  startDay: string;
  goalDate: string;
  todayTasks: PlanTaskView[];
  past: TimelineDay[];
  skills: SkillRow[];
  upcoming: PlanDay[];
  dropped: number;
  uncovered: string[];
  reviewAnswered: number;
  reviewGoal: number;
  daysLeft: number;
  minutesPerDay: number;
  form: Omit<ComponentProps<typeof PlanForm>, "onDone">;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [tasks, applyDone] = useOptimistic(todayTasks, (state, p: { id: string; done: boolean }) =>
    state.map((t) => (t.id === p.id ? { ...t, done: p.done } : t)),
  );

  if (editing) return <PlanForm {...form} onDone={() => setEditing(false)} />;

  const toggle = (t: PlanTaskView) =>
    startTransition(async () => {
      setError(null);
      applyDone({ id: t.id, done: !t.done });
      const res = await setTaskDone(t.id, !t.done);
      if (!res.ok) setError(res.error ?? "Couldn't save that. Try again.");
    });

  const doneCount = tasks.filter((t) => t.done).length;
  const minutesLeft = tasks.filter((t) => !t.done).reduce((n, t) => n + t.minutes, 0);
  const allDone = tasks.length > 0 && doneCount === tasks.length;

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-3xl font-semibold tabular-nums tracking-tight">
            {daysLeft > 0 ? `${daysLeft} ${daysLeft === 1 ? "day" : "days"}` : "Interview day"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {header.trackName} · {header.stageLabel} · {header.goalLabel} · {minutesPerDay} min a day
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Change plan
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (confirm("Delete your study plan? Your progress on problems, roadmaps and reviews stays.")) startTransition(() => deletePlan());
            }}
          >
            Delete
          </Button>
        </div>
      </div>

      {daysLeft > 0 ? <ProgressStrip startDay={startDay} today={today} goalDate={goalDate} past={past} /> : null}

      {uncovered.length ? (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          There isn&apos;t time to reach {listOf(uncovered)} before your interview. Add time a day or pick a later date.
        </p>
      ) : dropped > 0 ? (
        <p className="text-sm text-muted-foreground">
          Your plan covers every skill in the track. {dropped} more {dropped === 1 ? "task is" : "tasks are"} left out to fit your
          time, mostly extra problems.
        </p>
      ) : null}

      <section aria-labelledby="today-heading" id="today" className="scroll-mt-24">
        <div className="flex items-baseline justify-between gap-3 border-b pb-2">
          <h2 id="today-heading" className="text-lg font-semibold tracking-tight">
            Today
          </h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {allDone ? "All done" : `${doneCount}/${tasks.length} done · about ${minutesLeft} min left`}
          </span>
        </div>
        {tasks.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {daysLeft > 0 ? "Nothing left to plan for this track. Keep your daily review going." : "Good luck today. You've got this."}
          </p>
        ) : (
          <ul className="mt-2 divide-y">
            {tasks.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                onToggle={t.kind === "review" ? undefined : () => toggle(t)}
                note={t.kind === "review" && !t.done ? `${Math.min(reviewAnswered, reviewGoal)}/${reviewGoal} answers` : undefined}
              />
            ))}
          </ul>
        )}
        {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
        {allDone ? (
          <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm">
            Done for today. Close the tab and go build something, then come back tomorrow.{" "}
            <Link href="/launchpad" className="underline underline-offset-4">
              Ship it on Launchpad
            </Link>
          </p>
        ) : null}
      </section>

      {skills.length ? <SkillMap skills={skills} /> : null}

      {upcoming.length || past.length ? (
        <WeekTimeline today={today} days={[...past, { day: today, tasks }, ...upcoming]} />
      ) : null}
    </div>
  );
}

function TaskRow({ task, onToggle, note }: { task: PlanTaskView; onToggle?: () => void; note?: string }) {
  const Icon = kindIcon[task.kind];
  return (
    <li className="flex items-center gap-3 py-3">
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={task.done}
          aria-label={task.done ? `Mark “${task.title}” not done` : `Mark “${task.title}” done`}
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded border transition-colors",
            task.done ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
          )}
        >
          {task.done ? <Check className="size-3.5" aria-hidden /> : null}
        </button>
      ) : (
        <span
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded border",
            task.done ? "border-foreground bg-foreground text-background" : "border-dashed",
          )}
          title="Ticks itself when you reach the day's review goal"
        >
          {task.done ? <Check className="size-3.5" aria-hidden /> : null}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Link
          href={task.href}
          {...(task.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={cn("font-medium underline-offset-4 hover:underline", task.done && "text-muted-foreground line-through")}
        >
          {task.title}
          {task.external ? <ExternalLink className="ml-1 inline size-3 align-baseline" aria-label="(opens in a new tab)" /> : null}
        </Link>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Icon className="size-3" aria-hidden /> {kindLabel[task.kind]}
          </span>
          {task.kind !== "review" ? <span>{task.skill}</span> : null}
          {task.difficulty ? <span className="capitalize">{task.difficulty}</span> : null}
          <span>~{task.minutes} min</span>
          {note ? <span>{note}</span> : null}
        </p>
      </div>
    </li>
  );
}
