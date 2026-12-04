"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Searches on submit (Enter or the button), keeping the other filters and going back to
 * page 1, without a full page load. Still a plain GET form, so it works without JS too.
 */
export function JobSearch({
  q,
  hidden,
  action = "/jobs",
  placeholder = "Search by title or company, e.g. backend, Razorpay",
  label = "Search jobs",
}: {
  q?: string;
  hidden: Record<string, string | undefined>;
  action?: string;
  placeholder?: string;
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(q ?? "");
  const [pending, startTransition] = useTransition();
  const lastSent = useRef(q ?? "");

  // When the search changes from outside (e.g. "clear" chip), show the new value.
  useEffect(() => {
    if ((q ?? "") !== lastSent.current) {
      lastSent.current = q ?? "";
      setValue(q ?? "");
    }
  }, [q]);

  function go(next: string) {
    const trimmed = next.trim();
    if (trimmed === lastSent.current) return;
    lastSent.current = trimmed;
    const sp = new URLSearchParams(searchParams.toString());
    if (trimmed) sp.set("q", trimmed);
    else sp.delete("q");
    sp.delete("page");
    const qs = sp.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <form
      action={action}
      className="flex gap-2"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(value);
      }}
    >
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <div className="relative flex-1">
        {pending ? (
          <Loader2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
        ) : (
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        )}
        <Input
          name="q"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={80}
          placeholder={placeholder}
          aria-label={label}
          className="h-10 rounded-xl pl-9"
        />
      </div>
      <Button type="submit" className="h-10 rounded-xl px-4">
        Search
      </Button>
    </form>
  );
}
