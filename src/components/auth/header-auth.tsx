"use client";

import { SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { Bookmark, CalendarCheck, Loader2, Repeat, Settings, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const SYNC_TIMEOUT_MS = 10_000;

export function HeaderAuth({ serverSignedIn }: { serverSignedIn: boolean }) {
  const { isLoaded, isSignedIn } = useAuth();
  // Server's answer until Clerk loads (matches the HTML), Clerk's live state after.
  const signedIn = isLoaded ? Boolean(isSignedIn) : serverSignedIn;
  // Clerk already switched, but the server-rendered page (refreshed by Clerk via
  // router.refresh()) hasn't caught up yet.
  const syncing = isLoaded && signedIn !== serverSignedIn;

  return (
    <>
      {signedIn ? (
        // Fixed size so the avatar slot doesn't shift while Clerk's button mounts.
        <div className="flex size-8 items-center justify-center rounded-full bg-muted">
          <UserButton>
            <UserButton.MenuItems>
              <UserButton.Link label="Daily review" labelIcon={<Repeat className="size-4" />} href="/review" />
              <UserButton.Link label="Study plan" labelIcon={<CalendarCheck className="size-4" />} href="/plan" />
              <UserButton.Link label="Your profile" labelIcon={<UserRound className="size-4" />} href="/me" />
              <UserButton.Link label="Profile settings" labelIcon={<Settings className="size-4" />} href="/settings/profile" />
              <UserButton.Link label="Bookmarks" labelIcon={<Bookmark className="size-4" />} href="/bookmarks" />
            </UserButton.MenuItems>
          </UserButton>
        </div>
      ) : (
        // New visitors are the ones who need a nudge, so sign-up leads; sign-in stays one tap away
        // (on phones, inside the sign-up modal, where the nav row has no room for both).
        <div className="flex items-center gap-1">
          <SignInButton mode="modal">
            <Button variant="ghost" size="sm" className="max-sm:hidden">
              Sign in
            </Button>
          </SignInButton>
          <SignUpButton mode="modal">
            <Button size="sm">
              Sign up<span className="max-sm:hidden">&nbsp;free</span>
            </Button>
          </SignUpButton>
        </div>
      )}
      {syncing ? <AuthSyncNotice signingIn={signedIn} /> : null}
    </>
  );
}

function AuthSyncNotice({ signingIn }: { signingIn: boolean }) {
  // Safety net: if the refresh never lands (e.g. network error), don't spin forever.
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setExpired(true), SYNC_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, []);
  if (expired) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-28 sm:top-16 left-1/2 z-50 flex -translate-x-1/2 animate-in items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm shadow-md fade-in slide-in-from-top-2"
    >
      <Loader2 className="size-4 animate-spin text-muted-foreground" />
      {signingIn ? "Signing you in…" : "Signing you out…"}
    </div>
  );
}
