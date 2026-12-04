"use client";

import { useEffect } from "react";
import { markSavedSeen } from "@/lib/contribute/actions";

/** After the Saved tab has shown its "new" badges, records this visit for next time. */
export function MarkSeen({ repoIds }: { repoIds: string[] }) {
  const key = repoIds.join(",");
  useEffect(() => {
    if (key) void markSavedSeen(key.split(","));
  }, [key]);
  return null;
}
