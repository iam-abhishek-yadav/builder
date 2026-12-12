import { Container } from "@/components/container";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { cn } from "@/lib/utils";

/**
 * Loading state for the detail pages (sheet, article): the same back link,
 * header typography and spacing as the real page, so the content lands where the
 * placeholders were. `children` stands in for the page body.
 */
export function DetailSkeleton({
  backLabel,
  headerGap = "space-y-4",
  summaryLines = 2,
  children,
}: {
  backLabel: string;
  headerGap?: string;
  summaryLines?: number;
  children?: React.ReactNode;
}) {
  return (
    <Container className="py-12" aria-busy>
      {/* The back link is static text, so show it for real. */}
      <p className="text-sm text-muted-foreground">← {backLabel}</p>
      <div className={cn("mt-8 max-w-3xl", headerGap)}>
        <SkeletonText className="font-mono text-xs" width="6rem" />
        <SkeletonText as="h1" className="text-3xl leading-tight font-semibold tracking-tight sm:text-5xl" width="55%" />
        <SkeletonText className="text-lg" lines={summaryLines} lastWidth="45%" />
        <SkeletonText className="font-mono text-xs" width="12rem" />
      </div>
      <div className="mt-10">{children}</div>
    </Container>
  );
}

/** Mirrors SheetView: progress card, filter bar, then topic tables. */
export function SheetBodySkeleton({ topics = 2, rows = 5 }: { topics?: number; rows?: number }) {
  return (
    <div className="space-y-8" aria-hidden>
      <div className="grid gap-4 rounded-2xl border p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
        <div>
          <div className="flex items-baseline gap-2">
            <SkeletonText as="span" className="text-3xl font-semibold" width="2.5rem" />
            <SkeletonText as="span" width="6rem" />
          </div>
          <Skeleton className="mt-3 h-2 rounded-full" />
          <SkeletonText className="mt-3 text-sm" width="16rem" />
        </div>
        <div className="flex gap-2">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="min-w-20 rounded-xl bg-muted/50 px-3 py-2 text-center">
              <SkeletonText className="text-xs font-medium" width="2.5rem" />
              <SkeletonText className="font-mono text-sm" width="2.5rem" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-8 min-w-48 flex-1 rounded-lg sm:max-w-xs" />
        <Skeleton className="h-8 w-46 rounded-lg" />
        <Skeleton className="h-8 w-55 rounded-lg" />
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>
      {Array.from({ length: topics }, (_, t) => (
        <div key={t} className="overflow-hidden rounded-2xl border">
          <div className="flex items-center justify-between gap-4 border-b bg-muted/40 px-4 py-3">
            <SkeletonText className="font-semibold" width="7rem" />
            <SkeletonText className="font-mono text-xs" width="2rem" />
          </div>
          <div className="divide-y">
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-5 rounded-full" />
                <SkeletonText className="flex-1 text-sm" width={`${55 - (i % 3) * 10}%`} />
                <Skeleton className="h-5 w-14 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
