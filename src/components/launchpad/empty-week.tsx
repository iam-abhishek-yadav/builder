import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { dayOfMonth, formatWeekSpan, weekDays, weekdayNarrow } from "@/lib/launchpad/weeks";
import { cn } from "@/lib/utils";

/** The week has no launches. A Sunday-to-Saturday runway, with today marked when this week is open. */
export function EmptyWeek({
  weekKey,
  currentKey,
  todayKey,
}: {
  weekKey: string;
  currentKey: string;
  todayKey: string;
}) {
  const current = weekKey === currentKey;
  const dates = weekDays(weekKey);
  const span = formatWeekSpan(weekKey, currentKey);

  return (
    <div className="rounded-lg border px-5 py-12 sm:px-8 sm:py-16">
      {/* The week as seven days, today marked by weight and an outline, not color alone. */}
      <ol className="mx-auto mb-10 grid max-w-sm grid-cols-7" aria-hidden>
        {dates.map((iso) => {
          const today = current && iso === todayKey;
          return (
            <li key={iso} className="flex flex-col items-center gap-2">
              <span className={cn("text-label", today ? "font-medium text-foreground" : "text-muted-foreground")}>{weekdayNarrow(iso)}</span>
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-full text-sm tabular-nums sm:size-9",
                  today ? "bg-foreground font-medium text-background" : "border border-dashed text-muted-foreground",
                )}
              >
                {dayOfMonth(iso)}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mx-auto max-w-md text-center">
        <h2 className="text-heading">{current ? "Nothing launched this week yet" : "Nothing shipped this week"}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {current
            ? "The board runs Sunday through Saturday and ranks whatever builders ship. Yours can be the first."
            : `${span} passed with no launches. This week is open, or keep browsing.`}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {current ? (
            <Link href="/launch" className={buttonVariants()}>
              Launch a project
            </Link>
          ) : (
            <>
              <Link href="/launchpad" prefetch={true} className={buttonVariants()}>
                This week
              </Link>
              <Link href="/launch" className={buttonVariants({ variant: "outline" })}>
                Launch a project
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
