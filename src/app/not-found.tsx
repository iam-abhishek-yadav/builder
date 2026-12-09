import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { learnSections } from "@/lib/learn/sections";

export const metadata: Metadata = { title: "Not found", robots: { index: false } };

const destinations = [
  { href: "/launchpad", label: "Launchpad", description: "What builders shipped this week" },
  ...learnSections.map(({ href, label, description }) => ({ href, label, description })),
];

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-24 text-center">
      <div className="space-y-3">
        <p className="font-mono text-xs font-medium tracking-widest text-brand uppercase">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="text-muted-foreground">That page doesn&apos;t exist, or it was moved or unpublished.</p>
      </div>
      <ul className="divide-y rounded-xl border text-left">
        {destinations.map((d) => (
          <li key={d.href}>
            <Link href={d.href} className="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
              <span>
                <span className="block text-sm font-medium group-hover:text-brand">{d.label}</span>
                <span className="block text-xs text-muted-foreground">{d.description}</span>
              </span>
              <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        Back home
      </Link>
    </div>
  );
}
