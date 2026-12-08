"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { submitPageFeedback } from "@/lib/feedback/actions";
import type { FeedbackKind } from "@/lib/feedback/paths";

export function WasThisUsefulForm({
  path,
  kind,
  initial,
}: {
  path: string;
  kind: FeedbackKind;
  initial: { helpful: boolean; note: string | null } | null;
}) {
  const [choice, setChoice] = useState<boolean | null>(initial?.helpful ?? null);
  const [savedChoice, setSavedChoice] = useState<boolean | null>(initial?.helpful ?? null);
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(helpful: boolean, text: string) {
    setError(null);
    startTransition(async () => {
      const result = await submitPageFeedback({ path, kind, helpful, note: text });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSavedChoice(helpful);
      if (helpful) setNote("");
    });
  }

  const thanked = savedChoice !== null && savedChoice === choice && !error;

  return (
    <form
      className="mt-10 w-fit max-w-full rounded-lg border px-3 py-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (choice === false) save(false, note);
      }}
    >
      <fieldset disabled={pending} aria-labelledby={`feedback-label-${path}`}>
        <div className="flex items-center gap-3">
          <p id={`feedback-label-${path}`} className="text-xs text-muted-foreground">
            Was this useful?
          </p>
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="xs"
              variant={choice === true ? "default" : "outline"}
              aria-pressed={choice === true}
              onClick={() => {
                setChoice(true);
                save(true, "");
              }}
            >
              Yes
            </Button>
            <Button
              type="button"
              size="xs"
              variant={choice === false ? "default" : "outline"}
              aria-pressed={choice === false}
              onClick={() => setChoice(false)}
            >
              No
            </Button>
          </div>
        </div>
        {choice === false ? (
          <div className="mt-2 w-64 space-y-1.5">
            <label htmlFor={`feedback-note-${path}`} className="text-xs text-muted-foreground">
              What should we change?
            </label>
            <Textarea
              id={`feedback-note-${path}`}
              name="note"
              value={note}
              maxLength={500}
              placeholder="Optional"
              className="min-h-14 text-xs"
              onChange={(event) => setNote(event.target.value)}
            />
            <Button type="submit" size="xs">
              Send
            </Button>
          </div>
        ) : null}
        {thanked ? <p className="mt-1.5 text-xs text-muted-foreground">Thanks.</p> : null}
        {error ? <p className="mt-1.5 text-xs text-destructive">{error}</p> : null}
      </fieldset>
    </form>
  );
}
