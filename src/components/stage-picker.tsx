import { setStage } from "@/lib/stage-actions";
import { stages, type Stage } from "@/lib/stage";
import { cn } from "@/lib/utils";

/**
 * "I'm a…" switch for the homepage. A plain form, so it works before JavaScript loads.
 * Picking a stage reorders the sections below; "Everything" clears it.
 */
export function StagePicker({ stage }: { stage: Stage | null }) {
  const options = [...stages, { key: "", label: "Everything" }];
  return (
    <form action={setStage} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p id="stage-label" className="text-sm font-medium">
        Order the sections below for:
      </p>
      <div role="group" aria-labelledby="stage-label" className="flex flex-wrap gap-1">
        {options.map((o) => {
          const active = (stage ?? "") === o.key;
          return (
            <button
              key={o.label}
              type="submit"
              name="stage"
              value={o.key}
              aria-pressed={active}
              className={cn(
                "h-8 rounded-md border px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active ? "border-foreground bg-foreground text-background" : "border-input text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="w-full text-label text-muted-foreground sm:ml-auto sm:w-auto">
        Nothing is hidden; only the order changes.
      </p>
    </form>
  );
}
