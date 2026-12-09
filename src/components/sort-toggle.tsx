import Link from "next/link";
import { cn } from "@/lib/utils";

/** Top picks / Newest switch for a list. Plain links, so each order has its own URL. */
export function SortToggle({
  topHref,
  newHref,
  sort,
  topHint,
}: {
  topHref: string;
  newHref: string;
  sort?: "new";
  /** Tooltip for Top picks, saying how it spreads the list out. */
  topHint: string;
}) {
  const options = [
    { href: topHref, label: "Top picks", active: !sort, title: topHint },
    { href: newHref, label: "Newest", active: sort === "new", title: "Strictly newest first" },
  ];
  return (
    <nav aria-label="Sort" className="ml-auto">
      <ul className="flex gap-0.5 rounded-lg border p-0.5 text-xs">
        {options.map((o) => (
          <li key={o.label}>
            <Link
              href={o.href}
              scroll={false}
              title={o.title}
              aria-current={o.active ? "true" : undefined}
              className={cn(
                "inline-flex rounded-md px-2.5 py-1 whitespace-nowrap transition-colors",
                o.active ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
