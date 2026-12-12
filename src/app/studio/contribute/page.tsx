import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { AddRepoForm, RepoActions, SyncAllReposButton, SyncTabButton } from "@/components/contribute/repo-controls";
import { TableSkeleton } from "@/components/page-skeletons";
import { StudioNav } from "@/components/studio-nav";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/admin";
import { listReposForStudio } from "@/lib/contribute/queries";
import type { OssRepoStatus } from "@/db/schema";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Contribute · Studio", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

const statusTabs: { key: OssRepoStatus | "hidden" | "errors"; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "inactive", label: "Abandoned" },
  { key: "archived", label: "Archived" },
  { key: "not_found", label: "Not found" },
  { key: "pending", label: "Not synced" },
  { key: "hidden", label: "Hidden by you" },
  { key: "errors", label: "Sync errors" },
];
type Tab = (typeof statusTabs)[number]["key"];

const sourceLabel = { curated: "Our pick", goodfirstissue: "goodfirstissue.dev", launchpad: "Launchpad" } as const;

export default function StudioContributePage({ searchParams }: PageProps<"/studio/contribute">) {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div className="space-y-2">
          <Eyebrow>Studio</Eyebrow>
          <h1 className="text-title-sm">Contribute</h1>
          <p className="text-muted-foreground">
            Repos whose beginner issues are imported twice a day. Abandoned, archived and missing repos are hidden automatically;
            abandoned ones are rechecked on Sundays and come back once someone works on them again. Archived and missing repos
            aren&apos;t checked again.
          </p>
        </div>
        <StudioNav active="contribute" />
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <Repos searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Repos({ searchParams }: { searchParams: PageProps<"/studio/contribute">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = (statusTabs.find((t) => t.key === sp.status)?.key ?? "active") as Tab;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().toLowerCase();
  const all = await listReposForStudio();

  const inTab = (r: (typeof all)[number], t: Tab) =>
    t === "hidden" ? !r.enabled : t === "errors" ? Boolean(r.lastError) : r.enabled && r.status === t;
  const counts = Object.fromEntries(statusTabs.map((t) => [t.key, all.filter((r) => inTab(r, t.key)).length]));
  const rows = all.filter((r) => inTab(r, tab) && (!q || r.fullName.includes(q)));
  // Hidden, archived and missing repos are never bulk-synced; other tabs can re-sync their enabled repos.
  const final = (s: string) => s === "archived" || s === "not_found";
  const syncable =
    tab === "hidden" || final(tab) ? 0 : all.filter((r) => r.enabled && inTab(r, tab) && !final(r.status)).length;
  const issues = all.filter((r) => r.enabled && r.status === "active").reduce((n, r) => n + r.issueCount, 0);

  return (
    <div className="space-y-6 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">{all.length}</span> repos ·{" "}
          <span className="font-medium text-foreground tabular-nums">{issues.toLocaleString("en-IN")}</span> issues listed (taken ones included)
        </p>
        <SyncAllReposButton />
      </div>
      <AddRepoForm />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Repo status" className="flex flex-wrap gap-1 text-sm">
          {statusTabs.map((t) => (
            <Link
              key={t.key}
              href={`/studio/contribute?status=${t.key}`}
              aria-current={tab === t.key ? "true" : undefined}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors",
                tab === t.key ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t.label} <span className="font-mono text-xs opacity-70">{counts[t.key]}</span>
            </Link>
          ))}
        </nav>
        <form className="flex gap-2" role="search">
          <input type="hidden" name="status" value={tab} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Filter by name"
            aria-label="Filter repos by name"
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </form>
      </div>

      {syncable ? (
        <SyncTabButton
          key={tab}
          tab={tab}
          label={tab === "errors" ? `Retry ${syncable} failed` : `Sync these ${syncable}`}
        />
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">No repos here.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="text-label bg-muted/50 text-left text-muted-foreground font-medium">
              <tr>
                <th className="px-4 py-3 font-medium">Repo</th>
                <th className="px-4 py-3 font-medium">Issues</th>
                <th className="px-4 py-3 font-medium">Last human activity</th>
                <th className="px-4 py-3 font-medium">Synced (UTC)</th>
                <th className="px-4 py-3 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => {
                const full = `${r.owner}/${r.name}`;
                return (
                  <tr key={r.id} className={r.enabled ? "" : "text-muted-foreground"}>
                    <td className="px-4 py-3">
                      <a
                        href={`https://github.com/${full}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium hover:underline hover:underline-offset-4"
                      >
                        {full} <ExternalLink className="size-3" aria-hidden />
                      </a>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{sourceLabel[r.source]}</span>
                        {r.language ? <span>· {r.language}</span> : null}
                        {!r.enabled ? <Badge variant="outline">Hidden</Badge> : null}
                      </div>
                      {r.statusReason && r.status !== "active" ? <div className="max-w-sm text-xs text-muted-foreground">{r.statusReason}</div> : null}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{r.issueCount}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {r.lastHumanActivityAt ? dateFormat.format(r.lastHumanActivityAt) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="whitespace-nowrap text-muted-foreground">{r.lastSyncedAt ? dateFormat.format(r.lastSyncedAt) : "Never"}</div>
                      {r.lastError ? <div className="max-w-xs text-xs text-destructive">{r.lastError}</div> : null}
                    </td>
                    <td className="px-4 py-3">
                      <RepoActions id={r.id} name={full} enabled={r.enabled} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
