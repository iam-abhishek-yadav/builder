"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { unlockStudio, type UnlockState } from "@/lib/studio/actions";

export function UnlockForm() {
  const [state, action, pending] = useActionState<UnlockState, FormData>(unlockStudio, {});
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="studio-password">Password</Label>
        <Input
          id="studio-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "studio-password-error" : undefined}
        />
        {state.error ? (
          <p id="studio-password-error" role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        ) : null}
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Checking…" : "Unlock"}
      </Button>
    </form>
  );
}
