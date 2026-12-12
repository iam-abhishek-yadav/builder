/** Everything under "Learn": used by the header menu and the Learn hub tabs. */
export const learnSections = [
  { href: "/learn/dsa", label: "DSA visualizer", description: "Watch algorithms run step by step" },
  { href: "/practice", label: "DSA sheets", description: "Curated problem lists like Blind 75" },
  { href: "/learn/how-it-works", label: "How it works", description: "Interactive explainers: the event loop, Kafka" },
  { href: "/learn", label: "Articles", description: "Deep dives and case studies" },
] as const;

export type LearnSectionHref = (typeof learnSections)[number]["href"];

/** The section a path belongs to: the longest matching href, so /learn/dsa/... is "DSA visualizer", not "Articles". */
export function activeLearnSection(pathname: string): LearnSectionHref | undefined {
  return learnSections
    .filter((s) => pathname === s.href || pathname.startsWith(`${s.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
