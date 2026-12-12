"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { savePlan, type PlanFormState } from "@/lib/plan/actions";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; hint?: string };

export function PlanForm({
  tracks,
  stages,
  minutes,
  initial,
  minDate,
  maxDate,
  onDone,
}: {
  tracks: Option[];
  stages: Option[];
  minutes: readonly number[];
  initial: { track: string; stage: string; goalDate: string; minutesPerDay: number };
  minDate: string;
  maxDate: string;
  /** Shown when editing an existing plan. */
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState<PlanFormState, FormData>(async (prev, data) => {
    const res = await savePlan(prev, data);
    if (!res.error && !res.fieldErrors) onDone?.();
    return res;
  }, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form
      // Submitted by hand so a validation error keeps what was picked.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-8"
    >
      <Choice name="track" legend="What are you preparing for?" options={tracks} defaultValue={initial.track} error={errors.track?.[0]} />
      <Choice name="stage" legend="Where are you in your career?" options={stages} defaultValue={initial.stage} error={errors.stage?.[0]} />

      <div className="space-y-1.5">
        <Label htmlFor="goalDate">Interview date</Label>
        <Input
          id="goalDate"
          name="goalDate"
          type="date"
          required
          min={minDate}
          max={maxDate}
          defaultValue={initial.goalDate}
          className="w-auto"
          aria-invalid={errors.goalDate ? true : undefined}
          aria-describedby={errors.goalDate ? "goalDate-error" : undefined}
        />
        {errors.goalDate ? (
          <p id="goalDate-error" className="text-sm text-destructive">
            {errors.goalDate[0]}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">No date yet? Pick one about 30 days out. You can change it any time.</p>
        )}
      </div>

      <Choice
        name="minutesPerDay"
        legend="Time per day"
        description="Two hours at most. Spend the rest of your day building: projects teach what plans can't."
        options={minutes.map((m) => ({ value: String(m), label: m < 60 ? `${m} min` : `${m / 60} hr`.replace("1.5 hr", "1½ hr") }))}
        defaultValue={String(initial.minutesPerDay)}
        error={errors.minutesPerDay?.[0]}
      />

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Building your plan…" : "Build my plan"}
        </Button>
        {onDone ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function Choice({
  name,
  legend,
  description,
  options,
  defaultValue,
  error,
}: {
  name: string;
  legend: string;
  description?: string;
  options: Option[];
  defaultValue: string;
  error?: string;
}) {
  return (
    <fieldset className="space-y-2" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="text-sm font-medium">{legend}</legend>
      {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      <div className="flex flex-wrap gap-2 pt-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "cursor-pointer rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted",
              "has-checked:border-foreground has-checked:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            )}
          >
            <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} required className="sr-only" />
            <span className="font-medium">{o.label}</span>
            {o.hint ? <span className="ml-1.5 text-muted-foreground">{o.hint}</span> : null}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
