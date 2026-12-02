"use client";

import "./globals.css";

/** Last resort when the root layout itself fails: renders its own document. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full items-center justify-center bg-background p-6 font-sans text-foreground">
        <title>Something went wrong · Builder One Stop</title>
        <div role="alert" className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Builder One Stop didn&apos;t load</h1>
          <p className="text-muted-foreground">Something went wrong on our side. Try again in a moment.</p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => retry()}
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Try again
            </button>
            {/* A full page load, since the app shell itself failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the router may be broken here */}
            <a href="/" className="inline-flex h-9 items-center rounded-lg border px-4 text-sm font-medium hover:bg-muted">
              Go home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
