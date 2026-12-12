import Link from "next/link";
import { cn } from "@/lib/utils";

/** The product name in plain type: there is no logo mark (design.md, Identity). */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "shrink-0 rounded-md text-base font-semibold tracking-[-0.02em] whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      Builder One Stop
    </Link>
  );
}
