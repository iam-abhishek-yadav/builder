import { SectionTabs } from "@/components/section-tabs";
import { learnSections, type LearnSectionHref } from "@/lib/learn/sections";

/** Tabs across the Learn hub (see lib/learn/sections.ts). */
export function LearnTabs({ active }: { active: LearnSectionHref }) {
  return <SectionTabs label="Learn" items={learnSections} active={active} />;
}
