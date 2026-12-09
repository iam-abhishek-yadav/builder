"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteJob, saveJob, type JobFormState } from "@/lib/jobs/actions";
import { jobCities, jobLevels, jobRoles } from "@/lib/jobs/classify";
import { cn } from "@/lib/utils";

export type EditableJob = {
  id: string;
  title: string;
  company: string;
  applyUrl: string;
  location: string;
  cities: string[];
  remote: boolean;
  role: string;
  level: string;
  salary: string;
  note: string;
  /** Markdown. */
  description: string;
  /** yyyy-mm-dd or "" */
  deadline: string;
  featured: boolean;
  status: "open" | "closed";
};

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30";

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string[]; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error?.length ? (
        <p className="text-xs text-destructive">{error[0]}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function JobEditor({ job, justCreated = false }: { job: EditableJob | null; justCreated?: boolean }) {
  const [state, action, pending] = useActionState<JobFormState, FormData>(
    saveJob.bind(null, job?.id ?? null),
    justCreated ? { ok: true, message: "Job created and live on /jobs." } : {},
  );
  const err = state.fieldErrors ?? {};
  const status = state.status ?? job?.status ?? "open";

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/studio/jobs" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Jobs
        </Link>
        {job ? <Badge variant={status === "open" ? "default" : "outline"}>{status === "open" ? "Open" : "Closed"}</Badge> : null}
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">{job ? "Edit job" : "New hand-picked job"}</h1>

      <form action={action} className="mt-8 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="title" label="Title" error={err.title}>
            <Input id="title" name="title" required defaultValue={job?.title} placeholder="SDE Intern (Summer 2027)" aria-invalid={Boolean(err.title)} />
          </Field>
          <Field id="company" label="Company" error={err.company}>
            <Input id="company" name="company" required defaultValue={job?.company} placeholder="Google" aria-invalid={Boolean(err.company)} />
          </Field>
        </div>
        <Field id="applyUrl" label="Apply link" hint="The company's own posting or application form." error={err.applyUrl}>
          <Input id="applyUrl" name="applyUrl" type="url" required defaultValue={job?.applyUrl} placeholder="https://careers.example.com/…" className="font-mono text-xs" aria-invalid={Boolean(err.applyUrl)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="role" label="Role" error={err.role}>
            <select id="role" name="role" required defaultValue={job?.role ?? ""} className={selectClass} aria-invalid={Boolean(err.role)}>
              <option value="" disabled>
                Pick a role
              </option>
              {jobRoles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="level" label="Level" error={err.level}>
            <select id="level" name="level" required defaultValue={job?.level ?? ""} className={selectClass} aria-invalid={Boolean(err.level)}>
              <option value="" disabled>
                Pick a level
              </option>
              {jobLevels.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <fieldset className="space-y-3 rounded-xl border p-4">
          <legend className="px-1 text-sm font-medium">Location</legend>
          <Field id="location" label="As shown on the listing" hint="E.g. “Bengaluru, Hyderabad” or “Pan India”." error={err.location}>
            <Input id="location" name="location" defaultValue={job?.location} placeholder="Bengaluru" />
          </Field>
          <div>
            <p className="mb-2 text-sm">Cities, for the location filter</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {jobCities.map((c) => (
                <label key={c.key} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="cities" value={c.key} defaultChecked={job?.cities.includes(c.key)} className="size-4 accent-brand" />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="remote" defaultChecked={job?.remote} className="size-4 accent-brand" />
            Remote, open to candidates in India
          </label>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="salary" label="Salary / stipend (optional)" error={err.salary}>
            <Input id="salary" name="salary" defaultValue={job?.salary} placeholder="₹12–18 LPA or ₹50k/month" />
          </Field>
          <Field id="deadline" label="Apply by (optional)" hint="It closes automatically after this date (IST)." error={err.deadline}>
            <Input id="deadline" name="deadline" type="date" defaultValue={job?.deadline} />
          </Field>
        </div>
        <Field id="note" label="Note (optional)" hint="Eligibility, batch, process. Up to 280 characters." error={err.note}>
          <Textarea id="note" name="note" rows={3} maxLength={280} defaultValue={job?.note} placeholder="2026 & 2027 grads. Online test, then 2 interviews." />
        </Field>
        <Field
          id="description"
          label="Description (optional)"
          hint="Markdown. Paste the role's full text: the job's page shows it, and Google only lists jobs that have one."
          error={err.description}
        >
          <Textarea id="description" name="description" rows={10} maxLength={20000} defaultValue={job?.description} placeholder={"### What you'll do\n- Build…\n\n### What we look for\n- …"} />
        </Field>

        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="featured" defaultChecked={job?.featured} className="size-4 accent-brand" />
            Featured (pinned to the top)
          </label>
          <label className="flex items-center gap-2 text-sm">
            Status
            <select name="status" defaultValue={status} className={cn(selectClass, "w-auto")}>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t pt-6">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : job ? "Save" : "Create job"}
          </Button>
          <span role="status" aria-live="polite" className={cn("text-sm", state.error ? "text-destructive" : "text-muted-foreground")}>
            {state.error ?? state.message ?? ""}
          </span>
        </div>
      </form>

      {job ? (
        <form
          action={deleteJob.bind(null, job.id)}
          onSubmit={(e) => {
            if (!confirm("Delete this job?")) e.preventDefault();
          }}
          className="mt-10 border-t pt-6"
        >
          <Button type="submit" variant="destructive" size="sm">
            <Trash2 /> Delete job
          </Button>
        </form>
      ) : null}
    </div>
  );
}
