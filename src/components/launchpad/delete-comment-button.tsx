"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteComment } from "@/lib/launchpad/actions";

/** Shown to the comment's author and to admins. */
export function DeleteCommentButton({ commentId }: { commentId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <span className="inline-flex items-center gap-2">
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Delete this comment?")) return;
          setError(null);
          startTransition(async () => {
            const result = await deleteComment(commentId);
            if (!result.ok) setError(result.error);
          });
        }}
      >
        {pending ? "Deleting…" : "Delete"}
      </Button>
    </span>
  );
}
