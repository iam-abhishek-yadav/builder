import Link from "next/link";
import { Container } from "@/components/container";
import { Logo } from "@/components/logo";

const columns = [
  {
    title: "Learn",
    links: [
      { href: "/learn", label: "Articles" },
      { href: "/roadmaps", label: "Roadmaps" },
      { href: "/practice", label: "DSA sheets" },
    ],
  },
  {
    title: "More",
    links: [
      { href: "/jobs", label: "Jobs" },
      { href: "/contribute", label: "Good first issues" },
      { href: "/contribute/programs", label: "OSS programs" },
      { href: "https://tools.builderonline.site", label: "Tools", external: true },
    ],
  },
  {
    title: "Build",
    links: [
      { href: "/launchpad", label: "Launchpad" },
      { href: "/launch", label: "Launch a project" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t">
      <Container className="grid gap-10 py-12 sm:grid-cols-[1fr_auto_auto_auto] sm:gap-16">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">
            A home for engineers who ship: launch what you build and learn from real engineering.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title} className="space-y-3 text-sm">
            <h2 className="font-mono text-xs tracking-widest text-muted-foreground uppercase">{col.title}</h2>
            <ul className="-my-1 space-y-0.5">
              {col.links.map((l) => (
                <li key={l.href}>
                  {"external" in l ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="inline-block py-1 hover:text-brand">
                      {l.label} <span aria-hidden>↗</span>
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  ) : (
                    <Link href={l.href} className="inline-block py-1 hover:text-brand">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
    </footer>
  );
}
