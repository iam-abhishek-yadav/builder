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
    <div className="relative overflow-hidden rounded-2xl border">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--brand)_20%,transparent),transparent_58%)]"
        aria-hidden
      />
      <div
        className="bg-dot-grid pointer-events-none absolute inset-0 opacity-60 mask-[radial-gradient(ellipse_at_center,black_15%,transparent_72%)]"
        aria-hidden
      />
      <div className="relative px-5 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto mb-10 max-w-sm" aria-hidden>
          <div className="relative">
            <div
              className={cn(
                "absolute top-1/2 right-5 left-5 h-px -translate-y-1/2",
                current ? "bg-[linear-gradient(90deg,transparent,var(--brand),transparent)]" : "bg-border",
              )}
            />
            <ol className="relative grid grid-cols-7">
              {dates.map((iso) => {
                const today = current && iso === todayKey;
                return (
                  <li key={iso} className="flex justify-center">
                    <span
                      className={cn(
                        "grid size-8 place-items-center rounded-full border text-xs font-semibold tabular-nums sm:size-9",
                        today
                          ? "border-brand bg-brand text-brand-foreground shadow-[0_0_0_4px_color-mix(in_oklch,var(--brand)_22%,transparent)]"
                          : "border-dashed bg-background text-muted-foreground",
                      )}
                    >
                      {dayOfMonth(iso)}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <ol className="mt-2 grid grid-cols-7">
            {dates.map((iso) => (
              <li
                key={iso}
                className={cn(
                  "text-center font-mono text-[10px] tracking-wide uppercase",
                  current && iso === todayKey ? "text-brand" : "text-muted-foreground",
                )}
              >
                {weekdayNarrow(iso)}
              </li>
            ))}
          </ol>
        </div>

        <div className="mx-auto max-w-md text-center">
          <p className="font-mono text-[11px] font-medium tracking-widest text-brand uppercase">
            {current ? "Clear for launch" : "Quiet week"}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {current ? "The pad is clear" : "Nothing shipped this week"}
          </h2>
          <p className="mt-2 text-sm text-pretty text-muted-foreground">
            {current
              ? "Sunday through Saturday, this board ranks whatever builders ship. Yours can be the first."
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
    </div>
  );
}
