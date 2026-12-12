"use server";

import { and, eq, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { job, jobSource, jobSourceKind } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { jobCities, jobLevels, jobRoles } from "./classify";
import { experienceYears } from "./description";
import { providers } from "./providers";
import { syncAllSources, syncSource } from "./sync";
import { jobsTags } from "./tags";

export type ActionState = { ok?: boolean; message?: string; error?: string; fieldErrors?: Record<string, string[] | undefined> };

// ---- Companies (auto-import sources) ----

const BOARD_URL = [
  { kind: "greenhouse", re: /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board\?for=)?([\w-]+)/i },
  { kind: "lever", re: /jobs\.lever\.co\/([\w.-]+)/i },
  { kind: "ashby", re: /jobs\.ashbyhq\.com\/([\w.%-]+)/i },
  { kind: "smartrecruiters", re: /(?:jobs|careers)\.smartrecruiters\.com\/([\w-]+)/i },
  { kind: "workable", re: /apply\.workable\.com\/(?!api\/|j\/)([\w-]+)/i },
] as const;

/** A Workday careers URL, e.g. https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite. */
const WORKDAY_URL = /([\w-]+\.wd\d+\.myworkdayjobs\.com)\/(?:[a-z]{2}-[A-Z]{2}\/)?([\w-]+)/;

const sourceSchema = z.object({
  kind: z.enum(jobSourceKind.enumValues),
  token: z.string().trim().min(1, "Enter the board name or URL").max(200),
  company: z.string().trim().min(1, "Enter the company name").max(80),
});

/** Adds a company board after checking it responds, then imports it right away. */
export async function addSource(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = sourceSchema.safeParse({
    kind: formData.get("kind"),
    token: formData.get("token") ?? "",
    company: formData.get("company") ?? "",
  });
  if (!parsed.success) return { error: "Fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };

  // Accept a pasted board URL as well as the bare name; the URL also decides the provider.
  let { kind, token } = parsed.data;
  const wd = WORKDAY_URL.exec(token);
  if (wd) {
    kind = "workday";
    token = `${wd[1].toLowerCase()}/${wd[2]}`;
  } else {
    for (const b of BOARD_URL) {
      const m = b.re.exec(token);
      if (m) {
        kind = b.kind;
        token = decodeURIComponent(m[1]);
        break;
      }
    }
  }
  if (kind === "workday" ? !/^[\w-]+\.wd\d+\.myworkdayjobs\.com\/[\w-]+$/i.test(token) : !/^[\w.-]{1,100}$/.test(token)) return { error: "That board name doesn't look right.", fieldErrors: { token: ["Letters, numbers, dots and dashes only"] } };

  const [existing] = await db
    .select({ id: jobSource.id })
    .from(jobSource)
    .where(and(eq(jobSource.kind, kind), eq(jobSource.token, token)))
    .limit(1);
  if (existing) return { error: `${providers[kind].label} board "${token}" is already added.` };

  try {
    await providers[kind].fetch(token, { probe: true });
  } catch (e) {
    return { error: `Couldn't read ${providers[kind].label} board "${token}": ${e instanceof Error ? e.message : "fetch failed"}` };
  }

  const [source] = await db.insert(jobSource).values({ kind, token, company: parsed.data.company }).returning();
  const result = await syncSource(source);
  updateTag(jobsTags.feed);
  return result.ok
    ? { ok: true, message: `Added ${source.company}: ${result.kept} of ${result.fetched} jobs fit the feed.` }
    : { ok: true, message: `Added ${source.company}, but the first sync failed: ${result.error}` };
}

export async function toggleSource(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const [source] = await db.select().from(jobSource).where(eq(jobSource.id, id)).limit(1);
  if (!source) return;
  await db.update(jobSource).set({ enabled: !source.enabled }).where(eq(jobSource.id, id));
  // A paused company's jobs leave the feed now; resuming brings them back on the next sync.
  if (source.enabled) await db.update(job).set({ status: "closed" }).where(eq(job.sourceId, id));
  else await syncSource({ ...source, enabled: true });
  updateTag(jobsTags.feed);
}

export async function deleteSource(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  await db.delete(jobSource).where(eq(jobSource.id, id)); // jobs cascade
  updateTag(jobsTags.feed);
}

export async function syncSourceNow(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const [source] = await db.select().from(jobSource).where(eq(jobSource.id, id)).limit(1);
  if (!source) return;
  await syncSource(source);
  updateTag(jobsTags.feed);
}

export async function syncAllNow(): Promise<ActionState> {
  await requireAdmin();
  const r = await syncAllSources();
  updateTag(jobsTags.feed);
  return {
    ok: r.failed === 0,
    message: `Synced ${r.sources} companies: ${r.open} open jobs.${r.failed ? ` ${r.failed} failed, see the table.` : ""}`,
  };
}

// ---- Hand-picked jobs ----

const cityKeys = jobCities.map((c) => c.key) as [string, ...string[]];
const roleKeys = jobRoles.map((r) => r.key) as [string, ...string[]];
const levelKeys = jobLevels.map((l) => l.key) as [string, ...string[]];
const optional = (max: number) => z.string().trim().max(max, `At most ${max} characters`).transform((v) => v || null);

const jobSchema = z.object({
  title: z.string().trim().min(3, "At least 3 characters").max(200, "At most 200 characters"),
  company: z.string().trim().min(1, "Enter the company").max(80, "At most 80 characters"),
  applyUrl: z.url({ protocol: /^https?$/, error: "Enter a valid http(s) URL" }),
  location: z.string().trim().max(300),
  cities: z.array(z.enum(cityKeys)),
  remote: z.boolean(),
  role: z.enum(roleKeys, { error: "Pick a role" }),
  level: z.enum(levelKeys, { error: "Pick a level" }),
  salary: optional(120),
  note: optional(280),
  description: optional(20_000),
  deadline: z
    .union([z.literal(""), z.iso.date({ error: "Pick a date" })])
    .transform((v) => (v ? new Date(`${v}T23:59:59+05:30`) : null)),
  featured: z.boolean(),
  status: z.enum(["open", "closed"]),
});

export type JobFormState = ActionState & { status?: "open" | "closed" };

export async function saveJob(jobId: string | null, _prev: JobFormState, formData: FormData): Promise<JobFormState> {
  await requireAdmin();
  const text = (k: string) => String(formData.get(k) ?? "");
  const parsed = jobSchema.safeParse({
    title: text("title"),
    company: text("company"),
    applyUrl: text("applyUrl").trim(),
    location: text("location"),
    cities: formData.getAll("cities").map(String),
    remote: formData.get("remote") === "on",
    role: text("role"),
    level: text("level"),
    salary: text("salary"),
    note: text("note"),
    description: text("description"),
    deadline: text("deadline"),
    featured: formData.get("featured") === "on",
    status: text("status") || "open",
  });
  if (!parsed.success) return { error: "Fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  if (jobId && !z.uuid().safeParse(jobId).success) return { error: "Job not found." };

  const d = parsed.data;
  const cities = d.cities.length ? [...d.cities, "india"] : /\bindia\b/i.test(d.location) ? ["india"] : [];
  const row = {
    title: d.title,
    company: d.company,
    applyUrl: d.applyUrl,
    location: d.location || (d.remote ? "Remote" : ""),
    cities,
    remote: d.remote,
    role: d.role as (typeof jobRoles)[number]["key"],
    level: d.level as (typeof jobLevels)[number]["key"],
    salary: d.salary,
    note: d.note,
    description: d.description,
    experienceYears: experienceYears(d.description),
    deadline: d.deadline,
    featured: d.featured,
    status: d.status,
  };

  if (jobId) {
    const [updated] = await db
      .update(job)
      .set(row)
      .where(and(eq(job.id, jobId), isNull(job.sourceId)))
      .returning({ id: job.id });
    if (!updated) return { error: "Job not found." };
    updateTag(jobsTags.feed);
    return { ok: true, message: "Saved.", status: d.status };
  }
  const [created] = await db
    .insert(job)
    .values({ ...row, postedAt: new Date() })
    .returning({ id: job.id });
  updateTag(jobsTags.feed);
  redirect(`/studio/jobs/${created.id}?created=1`);
}

export async function deleteJob(jobId: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(jobId).success) return;
  await db.delete(job).where(and(eq(job.id, jobId), isNull(job.sourceId)));
  updateTag(jobsTags.feed);
  redirect("/studio/jobs");
}
