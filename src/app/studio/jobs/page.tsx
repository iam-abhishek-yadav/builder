import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TableSkeleton } from "@/components/page-skeletons";
import { ExternalLink, Plus } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { AddSourceForm, SourceActions, SyncAllButton } from "@/components/jobs/source-controls";
import { StudioNav } from "@/components/studio-nav";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requireAdmin } from "@/lib/admin";
import { providers } from "@/lib/jobs/providers";
import { listManualJobs, listSources } from "@/lib/jobs/queries";

export const metadata: Metadata = { title: "Jobs · Studio", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default function StudioJobsPage() {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div className="space-y-2">
          <Eyebrow>Studio</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight">Jobs</h1>
          <p className="text-muted-foreground">
            Companies imported daily, plus hand-picked jobs. Only tech roles in India or remote-eligible are kept.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StudioNav active="jobs" />
          <Link href="/studio/jobs/new" className={buttonVariants()}>
            <Plus /> New job
          </Link>
        </div>
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <Sections />
      </Suspense>
    </Container>
  );
}

async function Sections() {
  await requireAdmin();
  const [sources, manual] = await Promise.all([listSources(), listManualJobs()]);
  return (
    <div className="space-y-12 pt-8">
      <section className="space-y-4" aria-labelledby="companies">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="companies" className="text-lg font-semibold">
            Companies <span className="font-mono text-sm font-normal text-muted-foreground">{sources.length}</span>
          </h2>
          {sources.length ? <SyncAllButton /> : null}
        </div>
        <AddSourceForm />
        {sources.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
            No companies yet. Add one above and its open roles appear on /jobs right away.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left font-mono text-xs tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Open jobs</th>
                  <th className="px-4 py-3 font-medium">Last sync (UTC)</th>
                  <th className="px-4 py-3 font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sources.map((s) => (
                  <tr key={s.id} className={s.enabled ? "" : "text-muted-foreground"}>
                    <td className="px-4 py-3">
                      <div className="font-medium">
                        {s.company}
                        {!s.enabled ? <Badge variant="outline" className="ml-2">Paused</Badge> : null}
                      </div>
                      <a
                        href={providers[s.kind].boardUrl(s.token)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
                      >
                        {providers[s.kind].label} · {s.token} <ExternalLink className="size-3" aria-hidden />
                      </a>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{s.openCount}</td>
                    <td className="px-4 py-3">
                      <div className="whitespace-nowrap text-muted-foreground">{s.lastSyncedAt ? dateFormat.format(s.lastSyncedAt) : "Never"}</div>
                      {s.lastError ? <div className="max-w-xs text-xs text-destructive">{s.lastError}</div> : null}
                    </td>
                    <td className="px-4 py-3">
                      <SourceActions id={s.id} company={s.company} enabled={s.enabled} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4" aria-labelledby="handpicked">
        <h2 id="handpicked" className="text-lg font-semibold">
          Hand-picked jobs <span className="font-mono text-sm font-normal text-muted-foreground">{manual.length}</span>
        </h2>
        {manual.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
            Off-campus drives, internship programs and roles the import misses go here.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left font-mono text-xs tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Job</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Updated (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {manual.map((j) => (
                  <tr key={j.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link href={`/studio/jobs/${j.id}`} className="font-medium hover:text-brand">
                        {j.title}
                      </Link>
                      {j.featured ? <span className="ml-2 font-mono text-[10px] tracking-wider text-brand uppercase">Featured</span> : null}
                      <div className="text-xs text-muted-foreground">{j.company}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={j.status === "open" ? "default" : "outline"}>{j.status === "open" ? "Open" : "Closed"}</Badge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{dateFormat.format(j.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
