"use client";

import { SignInButton } from "@clerk/nextjs";
import { createContext, Suspense, use, useOptimistic, useTransition } from "react";
import { Bookmark } from "lucide-react";
import { useSignedIn } from "@/components/auth/use-signed-in";
import { toggleSavedRepo } from "@/lib/contribute/actions";
import { cn } from "@/lib/utils";

/** The viewer's saved repo ids, or null when signed out. Resolved after the cached list renders. */
type Saved = Promise<string[] | null>;
const SavedContext = createContext<Saved | null>(null);

export function SavedReposProvider({ saved, children }: { saved: Saved; children: React.ReactNode }) {
  return <SavedContext value={saved}>{children}</SavedContext>;
}

const base =
  "relative z-10 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

/** Save/unsave a repo. Sits on top of the row's full-size link, hence z-10. */
export function SaveRepoButton({ repoId, repoName }: { repoId: string; repoName: string }) {
  return (
    <Suspense fallback={<View saved={false} repoName={repoName} disabled />}>
      <Resolved repoId={repoId} repoName={repoName} />
    </Suspense>
  );
}

function Resolved({ repoId, repoName }: { repoId: string; repoName: string }) {
  const promise = use(SavedContext);
  const ids = promise ? use(promise) : null;
  const signedIn = useSignedIn(ids !== null);
  if (!signedIn) {
    return (
      <SignInButton mode="modal">
        <button type="button" className={cn(base, "text-muted-foreground")} aria-label={`Sign in to save ${repoName}`}>
          <Bookmark className="size-3.5" aria-hidden /> Save repo
        </button>
      </SignInButton>
    );
  }
  return <Toggle repoId={repoId} repoName={repoName} saved={ids?.includes(repoId) ?? false} />;
}

function Toggle({ repoId, repoName, saved }: { repoId: string; repoName: string; saved: boolean }) {
  const [active, flip] = useOptimistic(saved, (s) => !s);
  const [pending, startTransition] = useTransition();
  return (
    <View
      saved={active}
      repoName={repoName}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          flip(null);
          await toggleSavedRepo(repoId);
        })
      }
    />
  );
}

function View({ saved, repoName, disabled, onClick }: { saved: boolean; repoName: string; disabled?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Unsave ${repoName}` : `Save ${repoName} to follow its new issues`}
      disabled={disabled}
      onClick={onClick}
      className={cn(base, saved ? "text-foreground" : "text-muted-foreground", disabled && !onClick && "pointer-events-none")}
    >
      <Bookmark className={cn("size-3.5", saved && "fill-current")} aria-hidden /> {saved ? "Saved" : "Save repo"}
    </button>
  );
}
