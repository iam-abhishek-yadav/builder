import { cn } from "@/lib/utils";

/** Page-width wrapper on the shared 12-column grid. `narrow` is reading width (forms, articles). */
export function Container({
  className,
  narrow,
  ...props
}: React.ComponentProps<"div"> & { narrow?: boolean }) {
  return (
    <div
      className={cn("mx-auto w-full px-4 sm:px-6", narrow ? "max-w-3xl" : "max-w-6xl", className)}
      {...props}
    />
  );
}

/**
 * A quiet sentence-case label above a heading. Use it only when it adds context the heading
 * lacks (a topic or category), never to repeat the section the navigation already shows.
 */
export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("text-label font-medium text-muted-foreground", className)} {...props} />;
}
