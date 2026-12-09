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
    <form action={setStage} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-background px-4 py-3">
      <p id="stage-label" className="text-sm font-medium">
        Show me what fits:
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
                "rounded-md border px-2.5 py-1 text-sm transition-colors",
                active ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="w-full text-xs text-muted-foreground sm:ml-auto sm:w-auto">
        {stage ? "Sections are ordered for you. Everything is still here." : "Pick one to put what matters to you first."}
      </p>
    </form>
  );
}
