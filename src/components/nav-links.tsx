"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { activeLearnSection, learnSections } from "@/lib/learn/sections";
import { cn } from "@/lib/utils";

const TOOLS_URL = "https://tools.builderonline.site";

function ToolsLink() {
  return (
    // Phones: the nav row has room for four items; Tools stays in the footer there.
    <a href={TOOLS_URL} target="_blank" rel="noopener noreferrer" className={cn(linkClass(false), "max-sm:hidden")}>
      Tools <ArrowUpRight className="size-3.5 opacity-60" aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

const isUnder = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function linkClass(active: boolean) {
  return cn(
    "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
    active ? "text-foreground" : "text-muted-foreground",
  );
}

export function NavLinks() {
  const pathname = usePathname();
  const launchpadActive = isUnder(pathname, "/launchpad") || pathname.startsWith("/p/");
  const learnActive = learnSections.some((s) => isUnder(pathname, s.href));
  const jobsActive = isUnder(pathname, "/jobs");
  const contributeActive = isUnder(pathname, "/contribute");
  return (
    <>
      <Link href="/launchpad" className={linkClass(launchpadActive)} aria-current={launchpadActive ? "page" : undefined}>
        Launchpad
      </Link>
      <LearnMenu active={learnActive} pathname={pathname} />
      <Link href="/jobs" className={linkClass(jobsActive)} aria-current={jobsActive ? "page" : undefined}>
        Jobs
      </Link>
      <Link href="/contribute" className={linkClass(contributeActive)} aria-current={contributeActive ? "page" : undefined}>
        Contribute
      </Link>
      <ToolsLink />
    </>
  );
}

/**
 * Disclosure-style nav menu (button + list of links): opens on hover, click or keyboard,
 * closes on Escape, outside click, focus leaving, or navigation. Deliberately dependency-free
 * because it ships on every page.
 */
function LearnMenu({ active, pathname }: { active: boolean; pathname: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const panelId = useId();

  // Close after navigating (pathname changes).
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  // Hover only for mouse; touch opens/closes with the tap itself.
  function onHover(e: React.PointerEvent, next: boolean) {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(next), next ? 80 : 150);
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onPointerEnter={(e) => onHover(e, true)}
      onPointerLeave={(e) => onHover(e, false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => rootRef.current?.querySelector<HTMLAnchorElement>("a")?.focus());
          }
        }}
        className={cn(linkClass(active), open && "text-foreground")}
      >
        Learn <ChevronDown className={cn("size-3.5 opacity-60 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute top-full left-0 z-50 pt-2"
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const links = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>("a")];
          const i = links.indexOf(document.activeElement as HTMLAnchorElement);
          links[(i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
        }}
      >
        <ul className="w-72 animate-in rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-md fade-in-0 zoom-in-95 duration-100">
          {learnSections.map((s) => {
            const current = activeLearnSection(pathname) === s.href;
            return (
              <li key={s.href}>
                <Link
                  href={s.href}
                  aria-current={current ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-3 rounded-lg p-2.5 outline-none hover:bg-accent focus-visible:bg-accent"
                >
                  <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-md border", current && "border-brand text-brand")}>
                    <s.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="block text-xs text-muted-foreground">{s.description}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Plain links without the menu; used as the Suspense fallback. */
export function NavLinksStatic() {
  return (
    <>
      <Link href="/launchpad" className={linkClass(false)}>
        Launchpad
      </Link>
      <Link href="/learn" className={linkClass(false)}>
        Learn <ChevronDown className="size-3.5 opacity-60" aria-hidden />
      </Link>
      <Link href="/jobs" className={linkClass(false)}>
        Jobs
      </Link>
      <Link href="/contribute" className={linkClass(false)}>
        Contribute
      </Link>
      <ToolsLink />
    </>
  );
}
