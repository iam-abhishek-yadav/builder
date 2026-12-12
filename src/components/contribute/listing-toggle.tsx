"use client";

import { useState, useTransition } from "react";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setProjectListing, type ListingState } from "@/lib/contribute/actions";
import { cn } from "@/lib/utils";

/** Shown to a project's maker: list (or stop listing) the repo's good first issues on /contribute. */
export function ListingToggle({ projectId, initial }: { projectId: string; initial: ListingState }) {
  const [state, setState] = useState(initial);
  const [pending, startTransition] = useTransition();
  return (
    <section className="flex flex-wrap items-start gap-4 rounded-xl border p-4 text-sm" aria-labelledby="listing-heading">
      <Users className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1 space-y-1">
        <h2 id="listing-heading" className="font-medium">
          Find contributors
        </h2>
        <p className="text-muted-foreground">
          {state.listed
            ? "Your repo's good first issues are listed on Contribute. Only you see this panel."
            : "List your repo's “good first issue” and “help wanted” issues on Contribute, so new contributors find them. Only you see this panel."}
        </p>
        {state.message || state.error ? (
          <p role="status" className={cn(state.error ? "text-destructive" : "text-foreground")}>
            {state.error ?? state.message}
          </p>
        ) : null}
      </div>
      <Button
        variant={state.listed ? "outline" : "default"}
        size="sm"
        disabled={pending}
        onClick={() => startTransition(async () => setState(await setProjectListing(projectId, !state.listed)))}
      >
        {pending ? (state.listed ? "Removing…" : "Checking GitHub…") : state.listed ? "Stop listing" : "List issues"}
      </Button>
    </section>
  );
}
