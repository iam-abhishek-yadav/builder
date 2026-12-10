import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { UnlockForm } from "@/components/studio/unlock-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClerkAdmin } from "@/lib/admin";
import { isStudioUnlocked, studioPasswordHash } from "@/lib/studio/session";

export const metadata: Metadata = { title: "Unlock · Studio", robots: { index: false } };

export default function StudioUnlockPage() {
  return (
    <Container className="max-w-md py-24">
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <Unlock />
      </Suspense>
    </Container>
  );
}

async function Unlock() {
  await connection();
  const user = await requireClerkAdmin();
  if (await isStudioUnlocked(user.id)) redirect("/studio");
  const configured = Boolean(studioPasswordHash());
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Eyebrow>Studio</Eyebrow>
        <h1 className="text-2xl font-semibold tracking-tight">Enter the Studio password</h1>
        <p className="text-sm text-muted-foreground">You stay unlocked in this browser for 12 hours.</p>
      </div>
      {configured ? (
        <UnlockForm />
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          No password is set. Run <code className="font-mono">pnpm studio:hash</code>, put the line it prints
          in the environment as <code className="font-mono">STUDIO_PASSWORD_HASH</code>, then restart or redeploy.
        </p>
      )}
    </div>
  );
}
