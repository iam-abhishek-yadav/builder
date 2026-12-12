"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Pause, Play, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addSource, deleteSource, syncAllNow, syncSourceNow, toggleSource, type ActionState } from "@/lib/jobs/actions";
import { cn } from "@/lib/utils";

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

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

/** Add a company by board name or URL. The server checks the board, then imports it. */
export function AddSourceForm() {
  const [state, action] = useActionState<ActionState, FormData>(addSource, {});
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3 rounded-xl border p-4">
      <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,2fr)_minmax(0,1.5fr)_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="src-kind">Provider</Label>
          <select id="src-kind" name="kind" defaultValue="greenhouse" className={cn(selectClass, "w-full")}>
            <option value="greenhouse">Greenhouse</option>
            <option value="lever">Lever</option>
            <option value="ashby">Ashby</option>
            <option value="workday">Workday</option>
            <option value="smartrecruiters">SmartRecruiters</option>
            <option value="workable">Workable</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="src-token">Board name or URL</Label>
          <Input id="src-token" name="token" required placeholder="stripe or https://jobs.lever.co/meesho" aria-invalid={Boolean(err.token)} className="font-mono text-xs" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="src-company">Company name</Label>
          <Input id="src-company" name="company" required placeholder="Stripe" aria-invalid={Boolean(err.company)} />
        </div>
        <Submit pendingText="Checking…">
          <Plus /> Add
        </Submit>
      </div>
      <p className="text-xs text-muted-foreground">
        Find the board name in the company&apos;s careers links: boards.greenhouse.io/<b>name</b>, jobs.lever.co/<b>name</b>,
        jobs.ashbyhq.com/<b>name</b>, jobs.smartrecruiters.com/<b>name</b> or apply.workable.com/<b>name</b>. For Workday, paste the
        careers URL (<b>company.wd5.myworkdayjobs.com/Site</b>). Pasting a URL picks the provider for you.
      </p>
      <Message state={state} />
    </form>
  );
}

export function SyncAllButton() {
  const [state, action] = useActionState<ActionState, FormData>(syncAllNow, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <Submit variant="outline" size="sm" pendingText="Syncing all…">
        <RefreshCw /> Sync all now
      </Submit>
      <Message state={state} />
    </form>
  );
}

export function SourceActions({ id, company, enabled }: { id: string; company: string; enabled: boolean }) {
  return (
    <div className="flex justify-end gap-1">
      <form action={syncSourceNow.bind(null, id)}>
        <Submit variant="ghost" size="xs" pendingText="Syncing…" disabled={!enabled} aria-label={`Sync ${company} now`}>
          <RefreshCw /> Sync
        </Submit>
      </form>
      <form action={toggleSource.bind(null, id)}>
        <Submit variant="ghost" size="xs" pendingText="…" aria-label={enabled ? `Pause ${company}` : `Resume ${company}`}>
          {enabled ? <Pause /> : <Play />} {enabled ? "Pause" : "Resume"}
        </Submit>
      </form>
      <form
        action={deleteSource.bind(null, id)}
        onSubmit={(e) => {
          if (!confirm(`Remove ${company} and all its imported jobs?`)) e.preventDefault();
        }}
      >
        <Submit variant="ghost" size="xs" pendingText="…" aria-label={`Remove ${company}`} className="text-destructive">
          <Trash2 />
        </Submit>
      </form>
    </div>
  );
}
