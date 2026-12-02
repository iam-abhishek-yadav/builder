"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/** Any page that fails to render: header and footer stay, the page area offers a retry. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <div role="alert" className="mx-auto max-w-md space-y-4 px-4 py-24 text-center">
      <p className="font-mono text-xs font-medium tracking-widest text-brand uppercase">Something went wrong</p>
      <h1 className="text-2xl font-semibold tracking-tight">This page didn&apos;t load</h1>
      <p className="text-muted-foreground">
        It&apos;s probably a temporary hiccup on our side. Try again, and if it keeps happening, come back in a few minutes.
      </p>
      <div className="flex justify-center gap-2 pt-2">
        <Button onClick={() => retry()}>
          <RotateCw /> Try again
        </Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Go home
        </Link>
      </div>
      {digest ? <p className="pt-4 font-mono text-xs text-muted-foreground">Error ID: {digest}</p> : null}
    </div>
  );
}
