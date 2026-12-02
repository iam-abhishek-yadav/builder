import type { Metadata } from "next";
import { Suspense } from "react";
import { LaunchForm } from "@/components/launchpad/launch-form";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Launch a project" };

export default function LaunchPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Launch a project</h1>
        <p className="text-muted-foreground">
          Share something you built. It goes live on today&apos;s leaderboard right away.
        </p>
      </div>
      {/* The form needs no data, so it renders at once; the sign-in check runs beside it
          (the proxy already sends signed-out visitors to sign in). */}
      <LaunchForm />
      <Suspense>
        <RequireSignIn />
      </Suspense>
    </div>
  );
}

async function RequireSignIn() {
  await requireUser("/launch");
  return null;
}
