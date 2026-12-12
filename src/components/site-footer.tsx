import Link from "next/link";
import { Container } from "@/components/container";
import { Logo } from "@/components/logo";

const columns = [
  {
    title: "Learn",
    links: [
      { href: "/learn/dsa", label: "DSA visualizer" },
      { href: "/practice", label: "DSA sheets" },
      { href: "/learn/how-it-works", label: "How it works" },
      { href: "/learn", label: "Articles" },
    ],
  },
  {
    title: "Get hired",
    links: [
      { href: "/jobs", label: "Jobs" },
      { href: "/contribute", label: "Good first issues" },
      { href: "/contribute/programs", label: "Open source programs" },
    ],
  },
  {
    title: "Build",
    links: [
      { href: "/launchpad", label: "Launchpad" },
      { href: "/launch", label: "Launch a project" },
      { href: "https://tools.builderonline.site", label: "Tools", external: true },
    ],
  },
];

/** Quiet footer: the name, one line, and the site's sections. */
export function SiteFooter() {
  return (
    <footer className="mt-24 border-t">
      <Container className="grid grid-cols-2 gap-x-6 gap-y-10 py-12 sm:grid-cols-12">
        <div className="col-span-2 space-y-2 sm:col-span-6">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">Free tools and listings for engineers who learn by building.</p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="sm:col-span-2">
            <h2 className="text-label font-medium text-muted-foreground">{col.title}</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  {"external" in l ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="inline-block py-1 hover:underline hover:underline-offset-4">
                      {l.label} <span aria-hidden>↗</span>
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  ) : (
                    <Link href={l.href} className="inline-block py-1 hover:underline hover:underline-offset-4">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>
    </footer>
  );
}
