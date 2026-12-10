"use client";

import { useEffect } from "react";

/**
 * Sends one usage event per page per browser tab session. Articles count as read
 * after 15 seconds on the page; jobs count as opened right away.
 */
export function TrackView({ kind, path }: { kind: "article_read" | "job_opened"; path: string }) {
  useEffect(() => {
    const key = `tracked:${kind}:${path}`;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      // Storage blocked: still send, the server tolerates repeats.
    }
    const send = () => {
      try {
        sessionStorage.setItem(key, "1");
      } catch {}
      void fetch("/api/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, path }),
        keepalive: true,
      }).catch(() => {});
    };
    if (kind === "job_opened") {
      send();
      return;
    }
    const timer = window.setTimeout(send, 15_000);
    return () => window.clearTimeout(timer);
  }, [kind, path]);
  return null;
}
