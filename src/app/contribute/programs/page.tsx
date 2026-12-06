import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { ContributeTabs } from "@/components/contribute/contribute-tabs";
import { SavedBadge } from "@/components/contribute/saved-badge";
import { programs, programTagLabels, type Program } from "@/lib/contribute/programs";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Open source programs: GSoC, Hacktoberfest, Outreachy & more",
  description:
    "Paid and mentored open source programs for students and beginners: Google Summer of Code, Outreachy, LFX, GSSoC, Hacktoberfest and more, with when they usually open.",
  path: "/contribute/programs",
});

export default function ProgramsPage() {
  return (
    <Container className="py-12">
      <header className="max-w-2xl space-y-3">
        <Eyebrow>Contribute</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Open source programs</h1>
        <p className="text-pretty text-muted-foreground">
          Programs that pair you with mentors, and some that pay. Most pick people who&apos;ve already contributed, so
          start with a few good first issues in the project you want.
        </p>
      </header>
      <div className="mt-8">
        <ContributeTabs
          active="/contribute/programs"
          badge={
            <Suspense>
              <SavedBadge />
            </Suspense>
          }
        />
      </div>
      <Suspense fallback={<ProgramGrid month={null} />}>
        <ProgramGridNow />
      </Suspense>
      <p className="mt-8 text-xs text-muted-foreground">
        Timings are each program&apos;s usual pattern and can change. Check the official site for this year&apos;s dates.
      </p>
    </Container>
  );
}

/** "Applying soon" depends on today's month, so it's worked out per request. */
async function ProgramGridNow() {
  await connection();
  return <ProgramGrid month={new Date().getMonth() + 1} />;
}

function ProgramGrid({ month }: { month: number | null }) {
  const soon = (p: Program) => month !== null && (p.applyMonths.includes(month) || p.applyMonths.includes((month % 12) + 1));
  // Programs opening soon go first; the rest keep their order.
  const sorted = month === null ? programs : [...programs].sort((a, b) => Number(soon(b)) - Number(soon(a)));
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2">
      {sorted.map((p) => (
        <li key={p.name} className="group relative flex flex-col rounded-2xl border p-5 transition-colors hover:border-foreground/25">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="outline-none after:absolute after:inset-0 group-hover:text-brand focus-visible:underline">
                  {p.name}
                  <span className="sr-only"> (opens the official site)</span>
                </a>
              </h2>
              <p className="text-xs text-muted-foreground">{p.organizer}</p>
            </div>
            <span className="flex shrink-0 items-center gap-2">
              {soon(p) ? (
                <span className="rounded-full bg-emerald-600/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Applying soon
                </span>
              ) : null}
              <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-brand" aria-hidden />
            </span>
          </div>
          <p className="mt-3 text-sm text-pretty">{p.summary}</p>
          <dl className="mt-4 grid gap-2 text-sm">
            <Row label="Who">{p.who}</Row>
            <Row label="When">{p.timing}</Row>
            <Row label="Pay">{p.paid}</Row>
          </dl>
          <ul className="mt-4 flex flex-wrap gap-1.5 pt-1 text-xs">
            {p.tags.map((t) => (
              <li
                key={t}
                className={cn(
                  "rounded-md px-2 py-0.5",
                  t === "paid" ? "bg-emerald-600/10 font-medium text-emerald-700 dark:text-emerald-400" : "border text-muted-foreground",
                )}
              >
                {programTagLabels[t]}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[3.5rem_1fr] gap-2">
      <dt className="font-mono text-[11px] tracking-widest text-muted-foreground uppercase">{label}</dt>
      <dd className="text-pretty text-muted-foreground">{children}</dd>
    </div>
  );
}
