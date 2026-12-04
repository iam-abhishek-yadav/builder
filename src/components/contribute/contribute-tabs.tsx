import Link from "next/link";
import { Bookmark, CalendarDays, ListTodo } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/contribute", label: "Issues", icon: ListTodo },
  { href: "/contribute/saved", label: "Saved", icon: Bookmark },
  { href: "/contribute/programs", label: "Programs", icon: CalendarDays },
] as const;

export type ContributeTab = (typeof tabs)[number]["href"];

/** Tabs across Contribute: Issues · Saved · Programs. `badge` shows next to Saved (new issues). */
export function ContributeTabs({ active, badge }: { active: ContributeTab; badge?: React.ReactNode }) {
  return (
    <nav aria-label="Contribute" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1 rounded-lg border p-1 text-sm">
        {tabs.map((t) => {
          const current = t.href === active;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md px-3 py-1.5 whitespace-nowrap transition-colors",
                  current ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <t.icon className="size-4" aria-hidden />
                {t.label}
                {t.href === "/contribute/saved" ? badge : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
