import Link from "next/link";
import { BookOpen, Check, Code2, ExternalLink, Map as MapIcon, Play, Repeat, Undo2 } from "lucide-react";
import type { PlanTask } from "@/db/schema";
import { addDays, daysBetween, STRONG_PERCENT, WEAK_PERCENT } from "@/lib/plan/build";
import { cn } from "@/lib/utils";

export const kindIcon = { review: Repeat, article: BookOpen, explainer: Play, problem: Code2, step: MapIcon };
export const kindLabel = { review: "Review", article: "Read", explainer: "Explore", problem: "Solve", step: "Roadmap" };

type Task = PlanTask & { done?: boolean };
/** A day on the timeline. Past days carry done flags; future days are the current forecast. */
export type TimelineDay = { day: string; tasks: Task[]; final?: boolean };
export type SkillRow = { skill: string; planned: number; done: number; mastery: number | null };

const fmt = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
export const minutesLabel = (m: number) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`);
const work = (tasks: Task[]) => tasks.filter((t) => t.kind !== "review");

type Status = "done" | "partial" | "missed" | "unopened" | "today" | "future" | "final";

function pastStatus(d: TimelineDay | undefined): Status {
  if (!d) return "unopened";
  const n = d.tasks.filter((t) => t.done).length;
  return n === d.tasks.length ? "done" : n > 0 ? "partial" : "missed";
}

const statusClass: Record<Status, string> = {
  done: "bg-emerald-500",
  partial: "bg-emerald-500/45",
  missed: "bg-rose-500/40",
  unopened: "bg-muted-foreground/25",
  today: "bg-foreground",
  future: "bg-muted",
  final: "bg-muted border border-dashed border-muted-foreground/50",
};
const statusText: Record<Status, string> = {
  done: "all done",
  partial: "partly done",
  missed: "nothing done",
  unopened: "plan not opened",
  today: "today",
  future: "planned",
  final: "review only",
};

/** One cell per day from the plan's first day to the interview. */
export function ProgressStrip({ startDay, today, goalDate, past }: { startDay: string; today: string; goalDate: string; past: TimelineDay[] }) {
  const total = Math.max(1, daysBetween(startDay, goalDate));
  const byDay = new Map(past.map((d) => [d.day, d]));
  const cells = Array.from({ length: total }, (_, i) => {
    const day = addDays(startDay, i);
    const status: Status =
      day < today ? pastStatus(byDay.get(day)) : day === today ? "today" : day === addDays(goalDate, -1) && total >= 4 ? "final" : "future";
    return { day, status };
  });
  const elapsed = Math.min(total, daysBetween(startDay, today) + 1);
  const fullDays = cells.filter((c) => c.status === "done").length;
  const pastDays = cells.filter((c) => c.day < today).length;

  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`Day ${elapsed} of ${total}.${pastDays ? ` ${fullDays} of ${pastDays} past days fully done.` : ""}`}
        className="flex h-6 gap-px"
      >
        {cells.map((c) => (
          <span
            key={c.day}
            title={`${fmt(c.day, { weekday: "short", month: "short", day: "numeric" })}: ${statusText[c.status]}`}
            className={cn("min-w-px flex-1 rounded-[2px]", statusClass[c.status], c.status === "today" && "ring-2 ring-foreground ring-offset-1 ring-offset-background")}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="tabular-nums">
          Day {elapsed} of {total}
          {pastDays ? ` · ${fullDays} of ${pastDays} past ${pastDays === 1 ? "day" : "days"} fully done` : ""}
        </span>
        <span className="flex flex-wrap gap-x-3 gap-y-1" aria-hidden>
          {(["done", "partial", "missed", "future"] as const).map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <span className={cn("size-2.5 rounded-[2px]", statusClass[s])} /> {statusText[s]}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

/** Each skill's finished and planned tasks, beside its mastery from the daily review. */
export function SkillMap({ skills }: { skills: SkillRow[] }) {
  const max = Math.max(1, ...skills.map((s) => s.done + s.planned));
  return (
    <section aria-labelledby="covers">
      <h2 id="covers" className="border-b pb-2 text-lg font-semibold tracking-tight">
        What this plan covers
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Weak skills get more time. Mastery comes from your daily review; a dash means no review cards for it yet.
      </p>
      <ul className="mt-4 space-y-2.5">
        {skills.map((s) => (
          <li key={s.skill} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_9rem_5.5rem]">
            <span className="truncate font-medium" title={s.skill}>
              {s.skill}
            </span>
            <span className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span className="bg-foreground" style={{ width: `${(s.done / max) * 100}%` }} />
              <span className="bg-foreground/30" style={{ width: `${(s.planned / max) * 100}%` }} />
            </span>
            <span className="text-xs text-muted-foreground tabular-nums max-sm:hidden">
              {s.done} done · {s.planned} planned
            </span>
            <span
              className={cn(
                "text-right text-xs tabular-nums",
                s.mastery === null
                  ? "text-muted-foreground"
                  : s.mastery < WEAK_PERCENT
                    ? "text-amber-600 dark:text-amber-400"
                    : s.mastery >= STRONG_PERCENT
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "",
              )}
            >
              <span className="sr-only">
                {s.done} done, {s.planned} planned. Mastery{" "}
              </span>
              {s.mastery === null ? "–" : `${s.mastery}%`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Monday of the day's week. */
const weekOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Every day of the plan, grouped by week: past days with what got done, the rest as forecast. */
export function WeekTimeline({ days, today }: { days: TimelineDay[]; today: string }) {
  const weeks = new Map<string, TimelineDay[]>();
  for (const d of days) weeks.set(weekOf(d.day), [...(weeks.get(weekOf(d.day)) ?? []), d]);

  return (
    <section aria-labelledby="whole-plan">
      <h2 id="whole-plan" className="border-b pb-2 text-lg font-semibold tracking-tight">
        The whole plan
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Days ahead are rebuilt every day from what you&apos;ve finished and how your reviews go. Anything left undone moves to a later
        day.
      </p>
      <div className="mt-6 space-y-8">
        {[...weeks.entries()].map(([monday, list]) => {
          const ahead = list.filter((d) => d.day > today);
          const mins = ahead.reduce((n, d) => n + work(d.tasks).reduce((m, t) => m + t.minutes, 0), 0);
          return (
            <div key={monday}>
              <h3 className="flex items-baseline justify-between gap-3 text-sm font-medium">
                <span>
                  Week of {fmt(monday, { month: "short", day: "numeric" })}
                  {monday <= today && today <= addDays(monday, 6) ? <span className="ml-2 text-xs text-muted-foreground">this week</span> : null}
                </span>
                {mins ? <span className="text-xs font-normal text-muted-foreground tabular-nums">{minutesLabel(mins)} ahead</span> : null}
              </h3>
              <ul className="mt-2 divide-y rounded-xl border">
                {list.map((d) => (
                  <DayRow key={d.day} day={d} today={today} />
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DayRow({ day, today }: { day: TimelineDay; today: string }) {
  const isPast = day.day < today;
  const isToday = day.day === today;
  const tasks = work(day.tasks);
  const skills = [...new Set(tasks.map((t) => t.skill))];
  const mins = tasks.reduce((n, t) => n + t.minutes, 0);
  const doneCount = day.tasks.filter((t) => t.done).length;
  const label = isToday ? "Today" : fmt(day.day, { weekday: "short", month: "short", day: "numeric" });

  if (isToday) {
    return (
      <li className="flex items-center gap-3 bg-muted/40 px-4 py-3 text-sm">
        <span className="w-24 shrink-0 font-medium">{label}</span>
        <a href="#today" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          {doneCount}/{day.tasks.length} done · see today&apos;s list above
        </a>
      </li>
    );
  }
  if (day.final) {
    return (
      <li className="flex items-center gap-3 px-4 py-3 text-sm">
        <span className="w-24 shrink-0 font-medium">{label}</span>
        <span className="text-muted-foreground">Daily review only. Rest, and skim your notes.</span>
      </li>
    );
  }

  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
          <span className="w-24 shrink-0 font-medium">{label}</span>
          <span className="flex min-w-0 flex-1 flex-wrap gap-1">
            {skills.length ? (
              skills.map((s) => (
                <span key={s} className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-muted-foreground">Daily review</span>
            )}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {isPast ? (
              <span className={cn(doneCount === day.tasks.length ? "text-emerald-600 dark:text-emerald-400" : "")}>
                {doneCount}/{day.tasks.length} done
              </span>
            ) : (
              minutesLabel(mins + 10)
            )}
          </span>
        </summary>
        <ul className="space-y-2 px-4 pb-4 pl-[7.75rem] max-sm:pl-4">
          {day.tasks.map((t) => {
            const Icon = kindIcon[t.kind];
            return (
              <li key={t.id} className="flex items-start gap-2 text-sm">
                {isPast ? (
                  t.done ? (
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Done" />
                  ) : (
                    <Undo2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Not done, moved to a later day" />
                  )
                ) : (
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="min-w-0">
                  <Link
                    href={t.href}
                    {...(t.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className={cn("underline-offset-4 hover:underline", isPast && t.done && "text-muted-foreground")}
                  >
                    {t.title}
                    {t.external ? <ExternalLink className="ml-1 inline size-3" aria-label="(opens in a new tab)" /> : null}
                  </Link>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {kindLabel[t.kind]}
                    {t.difficulty ? ` · ${t.difficulty}` : ""} · {t.minutes}m{isPast && !t.done && t.kind !== "review" ? " · moved later" : ""}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </details>
    </li>
  );
}
