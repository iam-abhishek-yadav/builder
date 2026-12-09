"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  dayOfMonth,
  formatDayLong,
  formatWeekSpan,
  launchpadHref,
  shiftWeekKey,
  visibleWeekKeys,
  weekChipLabel,
  weekDays,
  weekdayNarrow,
  weekKicker,
} from "@/lib/launchpad/weeks";
import { cn } from "@/lib/utils";

export function WeekNav({
  selectedKey,
  currentKey,
  earliestKey,
  todayKey,
  counts,
}: {
  selectedKey: string;
  currentKey: string;
  earliestKey: string | null;
  todayKey: string;
  counts: number[];
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const prevKey = shiftWeekKey(selectedKey, -1);
  const nextKey = shiftWeekKey(selectedKey, 1);
  const canPrev = Boolean(prevKey && earliestKey && prevKey >= earliestKey);
  const canNext = Boolean(nextKey && nextKey <= currentKey);
  const dates = weekDays(selectedKey);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const chips = visibleWeekKeys(selectedKey, currentKey, earliestKey);
  const isCurrent = selectedKey === currentKey;

  useEffect(() => {
    const rail = railRef.current;
    const chip = rail?.querySelector<HTMLElement>("[aria-current='page']");
    if (!rail || !chip || rail.scrollWidth <= rail.clientWidth) return;
    const railBox = rail.getBoundingClientRect();
    const chipBox = chip.getBoundingClientRect();
    rail.scrollLeft += chipBox.left - railBox.left - (rail.clientWidth - chipBox.width) / 2;
  }, [selectedKey]);

  return (
    <nav aria-label="Launch weeks" className="rounded-2xl border bg-muted/40 p-3 sm:p-4">
      <div className="flex items-center gap-2 sm:gap-3">
        <WeekStep
          href={prevKey ? launchpadHref(prevKey, currentKey) : "/launchpad"}
          label={prevKey ? `Previous week, ${formatWeekSpan(prevKey, currentKey)}` : "Previous week"}
          enabled={canPrev}
          direction="prev"
        />
        <div className="min-w-0 flex-1 text-center">
          <p className="font-mono text-[11px] font-medium tracking-widest text-brand uppercase">
            {weekKicker(selectedKey, currentKey)}
          </p>
          <p className="text-sm font-semibold tracking-tight text-balance sm:text-base">
            {formatWeekSpan(selectedKey, currentKey)}
          </p>
          {total > 0 ? (
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {total === 1 ? "1 launch" : `${total} launches`}
            </p>
          ) : null}
          {isCurrent ? null : (
            <Link
              href="/launchpad"
              prefetch={true}
              className="mt-1 inline-block text-xs font-medium text-brand underline-offset-4 hover:underline"
            >
              Back to this week
            </Link>
          )}
        </div>
        <WeekStep
          href={nextKey ? launchpadHref(nextKey, currentKey) : "/launchpad"}
          label={nextKey ? `Next week, ${formatWeekSpan(nextKey, currentKey)}` : "Next week"}
          enabled={canNext}
          direction="next"
        />
      </div>

      {total > 0 ? (
        <ol className="mt-3 grid grid-cols-7 gap-1 border-t pt-3" aria-label="Days this week">
          {dates.map((iso, i) => {
            const count = counts[i] ?? 0;
            const today = iso === todayKey;
            const future = iso > todayKey;
            const label = `${formatDayLong(iso)}, ${count === 1 ? "1 launch" : `${count} launches`}`;
            const className = cn(
              "flex flex-col items-center gap-0.5 rounded-xl border px-0.5 py-2 text-center",
              today && "border-brand bg-brand/10",
              !today && count > 0 && "bg-background hover:border-foreground/30",
              count === 0 && "border-dashed",
              future && "opacity-50",
            );
            const body = (
              <>
                <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                  {weekdayNarrow(iso)}
                </span>
                <span className="text-sm font-semibold tabular-nums leading-none">{dayOfMonth(iso)}</span>
                <span className={cn("font-mono text-[10px] tabular-nums", count > 0 ? "text-foreground" : "text-muted-foreground/70")}>
                  {count > 0 ? count : "–"}
                </span>
              </>
            );
            return (
              <li key={iso}>
                {count > 0 ? (
                  <a href={`#day-${iso}`} aria-label={label} className={className}>
                    {body}
                  </a>
                ) : (
                  <div className={className}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      ) : null}

      {chips.length > 1 ? (
        <div
          ref={railRef}
          className="mt-3 flex gap-1.5 overflow-x-auto border-t px-0.5 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Nearby weeks"
        >
          {chips.map((key) => {
            const selected = key === selectedKey;
            return (
              <Link
                key={key}
                href={launchpadHref(key, currentKey)}
                prefetch={true}
                aria-current={selected ? "page" : undefined}
                title={formatWeekSpan(key, currentKey)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors",
                  selected ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                )}
              >
                {weekChipLabel(key, currentKey)}
              </Link>
            );
          })}
        </div>
      ) : null}
    </nav>
  );
}

function WeekStep({
  href,
  label,
  enabled,
  direction,
}: {
  href: string;
  label: string;
  enabled: boolean;
  direction: "prev" | "next";
}) {
  const icon = direction === "prev" ? <ChevronLeft /> : <ChevronRight />;
  if (!enabled) {
    return (
      <span className={buttonVariants({ variant: "outline", size: "icon", className: "opacity-30" })} aria-hidden>
        {icon}
      </span>
    );
  }
  return (
    <Link href={href} prefetch={true} aria-label={label} className={buttonVariants({ variant: "outline", size: "icon" })}>
      {icon}
    </Link>
  );
}
