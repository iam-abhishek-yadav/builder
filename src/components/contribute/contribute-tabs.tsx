import { SectionTabs } from "@/components/section-tabs";

const tabs = [
  { href: "/contribute", label: "Issues" },
  { href: "/contribute/saved", label: "Saved" },
  { href: "/contribute/programs", label: "Programs" },
] as const;

export type ContributeTab = (typeof tabs)[number]["href"];

/** Tabs across Contribute: Issues · Saved · Programs. `badge` shows next to Saved (new issues). */
export function ContributeTabs({ active, badge }: { active: ContributeTab; badge?: React.ReactNode }) {
  return (
    <SectionTabs
      label="Contribute"
      items={tabs.map((t) => (t.href === "/contribute/saved" ? { ...t, extra: badge } : t))}
      active={active}
    />
  );
}
