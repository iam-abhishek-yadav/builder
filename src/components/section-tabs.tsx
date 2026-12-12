import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Underlined tabs for moving between the pages of one section. The current tab gets foreground
 * text and a rule, so it never depends on color alone. Scrolls sideways on narrow screens.
 */
export function SectionTabs({
  label,
  items,
  active,
}: {
  label: string;
  items: readonly { href: string; label: string; extra?: React.ReactNode }[];
  active: string;
}) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max min-w-full gap-6 border-b text-sm">
        {items.map((t) => {
          const current = t.href === active;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex h-10 items-center gap-2 border-b whitespace-nowrap outline-none transition-colors focus-visible:text-foreground focus-visible:underline",
                  current ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
                {t.extra}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
