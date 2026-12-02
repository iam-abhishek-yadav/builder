import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { cn } from "@/lib/utils";

/** Mirrors the Studio list tables: header row, then title + slug rows. */
export function TableSkeleton({ columns = 4, rows = 5, className }: { columns?: number; rows?: number; className?: string }) {
  return (
    <div className={cn("mt-6 overflow-hidden rounded-xl border", className)} aria-busy>
      <div className="flex gap-4 bg-muted/50 px-4 py-3">
        {Array.from({ length: columns }, (_, i) => (
          <SkeletonText key={i} className={cn("font-mono text-xs", i === 0 ? "flex-[3]" : "flex-1")} width={i === 0 ? "3rem" : "4rem"} />
        ))}
      </div>
      <div className="divide-y">
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex items-start gap-4 px-4 py-3 text-sm">
            <div className="flex-[3]">
              <SkeletonText className="font-medium" width={`${55 - (r % 3) * 10}%`} />
              <SkeletonText className="font-mono text-xs" width="35%" />
            </div>
            {Array.from({ length: columns - 1 }, (_, c) => (
              <SkeletonText key={c} className="flex-1" width="60%" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Mirrors a stack of labelled form fields (label + input), with optional textareas. */
export function FormSkeleton({ fields = 5, textareas = [] as number[], className }: { fields?: number; textareas?: number[]; className?: string }) {
  return (
    <div className={cn("space-y-5", className)} aria-busy>
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-1.5">
          <SkeletonText className="text-sm leading-none font-medium" width={`${5 + (i % 3) * 2}rem`} />
          <Skeleton className={cn("rounded-lg", textareas.includes(i) ? "h-24" : "h-8")} />
        </div>
      ))}
      <Skeleton className="h-8 w-28 rounded-lg" />
    </div>
  );
}

/** Full-height placeholder for the Studio editors (toolbar strip + body). */
export function EditorSkeleton() {
  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col" aria-busy>
      <div className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6">
          <SkeletonText className="text-sm" width="4rem" />
          <Skeleton className="h-5 w-14 rounded-4xl" />
          <Skeleton className="ml-auto h-8 w-40 rounded-lg" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-8 sm:px-6">
        <SkeletonText className="text-3xl font-semibold" width="40%" />
        <FormSkeleton fields={3} textareas={[2]} />
      </div>
    </div>
  );
}
