"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Pause, Play, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addRepo, deleteRepo, syncAllReposNow, syncRepoNow, syncReposInTab, toggleRepo, type ActionState } from "@/lib/contribute/actions";
import { cn } from "@/lib/utils";

function Submit({ children, pendingText, disabled, ...props }: React.ComponentProps<typeof Button> & { pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || disabled} {...props}>
      {pending ? pendingText : children}
    </Button>
  );
}

function Message({ state }: { state: ActionState }) {
  const text = state.error ?? state.message;
  if (!text) return null;
  return (
    <p role="status" className={cn("text-sm", state.error ? "text-destructive" : "text-muted-foreground")}>
      {text}
    </p>
  );
}

/** Add a repo by owner/name or URL. The server checks GitHub, then syncs it. */
export function AddRepoForm() {
  const [state, action] = useActionState<ActionState, FormData>(addRepo, {});
  return (
    <form action={action} className="space-y-3 rounded-xl border p-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="repo">GitHub repo</Label>
          <Input id="repo" name="repo" required placeholder="owner/name or https://github.com/owner/name" className="font-mono text-xs" />
        </div>
        <Submit pendingText="Checking…">
          <Plus /> Add
        </Submit>
      </div>
      <p className="text-xs text-muted-foreground">
        Its beginner issues show up right away if a person merged a PR or committed in the last 90 days.
      </p>
      <Message state={state} />
    </form>
  );
}

export function SyncAllReposButton() {
  const [state, action] = useActionState<ActionState, FormData>(syncAllReposNow, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <Submit variant="outline" size="sm" pendingText="Syncing all (a few minutes)…">
        <RefreshCw /> Sync all now
      </Submit>
      <Message state={state} />
    </form>
  );
}

/** Re-syncs every repo in the current Studio tab, e.g. all the failed ones under Sync errors. */
export function SyncTabButton({ tab, label }: { tab: string; label: string }) {
  const [state, action] = useActionState<ActionState, FormData>(() => syncReposInTab(tab), {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <Submit variant="outline" size="sm" pendingText="Syncing (can take a few minutes)…">
        <RefreshCw /> {label}
      </Submit>
      <Message state={state} />
    </form>
  );
}

export function RepoActions({ id, name, enabled }: { id: string; name: string; enabled: boolean }) {
  return (
    <div className="flex justify-end gap-1">
      <form action={syncRepoNow.bind(null, id)}>
        <Submit variant="ghost" size="xs" pendingText="Syncing…" disabled={!enabled} aria-label={`Sync ${name} now`}>
          <RefreshCw /> Sync
        </Submit>
      </form>
      <form action={toggleRepo.bind(null, id)}>
        <Submit variant="ghost" size="xs" pendingText="…" aria-label={enabled ? `Hide ${name}` : `Show ${name}`}>
          {enabled ? <Pause /> : <Play />} {enabled ? "Hide" : "Show"}
        </Submit>
      </form>
      <form
        action={deleteRepo.bind(null, id)}
        onSubmit={(e) => {
          if (!confirm(`Remove ${name}? Its issues go, and anyone who saved it loses it.`)) e.preventDefault();
        }}
      >
        <Submit variant="ghost" size="xs" pendingText="…" aria-label={`Remove ${name}`} className="text-destructive">
          <Trash2 />
        </Submit>
      </form>
    </div>
  );
}
