"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Check, Copy, Share2, X as Close } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shareReadiness } from "@/lib/review/share-actions";
import { readinessHeadline, shareText } from "@/lib/review/tracks";

/**
 * Owner-only "Share" on a readiness track: freezes the score into a /ready/<id> link, then
 * offers LinkedIn, X, copy and the system share sheet, with a preview of the card they'll show.
 */
export function ShareReadinessButton({ track, goal, percent }: { track: string; goal: string; percent: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open() {
    setError(null);
    startTransition(async () => {
      const res = await shareReadiness(track);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setId(res.id);
      dialog.current?.showModal();
    });
  }

  return (
    <>
      <Button variant="outline" size="xs" onClick={open} disabled={pending} aria-haspopup="dialog">
        <Share2 /> {pending ? "Making card…" : "Share"}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <dialog
        ref={dialog}
        aria-labelledby={`share-${track}-title`}
        className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl border bg-background p-0 text-foreground shadow-xl backdrop:bg-black/50"
        onClick={(e) => {
          // A click on the backdrop lands on the dialog element itself.
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id={`share-${track}-title`} className="text-base font-semibold">
              Share your readiness
            </h2>
            <Button variant="ghost" size="icon-sm" onClick={() => dialog.current?.close()} aria-label="Close">
              <Close />
            </Button>
          </div>
          {id ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- the generated share card itself */}
              <img
                src={`/ready/${id}/opengraph-image`}
                alt={readinessHeadline(percent, goal)}
                width={1200}
                height={630}
                className="mt-4 aspect-[1200/630] w-full rounded-lg border bg-muted"
              />
              <p className="mt-3 text-xs text-muted-foreground">
                This is a snapshot of today&apos;s score. Anyone with the link can see it, and you can delete the link from its page.
              </p>
              <ShareLinks id={id} text={shareText(percent, goal)} className="mt-4" />
            </>
          ) : null}
        </div>
      </dialog>
    </>
  );
}

const noSubscribe = () => () => {};

/** LinkedIn, X, copy link and (where the browser has one) the system share sheet. */
export function ShareLinks({ id, text, className }: { id: string; text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}/ready/${id}`;

  function popup(href: string) {
    window.open(href, "_blank", "noopener,noreferrer,width=600,height=640");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url());
    }
  }

  // False on the server and during hydration, so the markup matches; true after where supported.
  const canShare = useSyncExternalStore(noSubscribe, () => typeof navigator.share === "function", () => false);

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => popup(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url())}`)}>
          Share on LinkedIn
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => popup(`https://x.com/intent/post?${new URLSearchParams({ text, url: url() })}`)}
        >
          Post on X
        </Button>
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
        </Button>
        {canShare ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigator.share({ title: text, text, url: url() }).catch(() => {})}
          >
            <Share2 /> More
          </Button>
        ) : null}
      </div>
      <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        LinkedIn doesn&apos;t take prefilled text, so paste this in your post: <span className="text-foreground">{text}</span>
      </p>
      <span className="sr-only" aria-live="polite">
        {copied ? "Link copied to the clipboard" : ""}
      </span>
    </div>
  );
}
