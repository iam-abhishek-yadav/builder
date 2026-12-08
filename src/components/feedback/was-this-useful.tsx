import { connection } from "next/server";
import { Suspense } from "react";
import { getMyFeedback } from "@/lib/feedback/queries";
import type { FeedbackKind } from "@/lib/feedback/paths";
import { getVisitorId } from "@/lib/feedback/visitor";
import { WasThisUsefulForm } from "./was-this-useful-form";

/** "Was this useful?" for one learning page. The lookup stays inside Suspense. */
export function WasThisUseful({ path, kind }: { path: string; kind: FeedbackKind }) {
  return (
    <Suspense fallback={null}>
      <WasThisUsefulLoader path={path} kind={kind} />
    </Suspense>
  );
}

async function WasThisUsefulLoader({ path, kind }: { path: string; kind: FeedbackKind }) {
  // The lookup reads a cookie and the database. Both have to wait until the request,
  // or the prerender trips on the driver's clock.
  await connection();
  const visitorId = await getVisitorId();
  const initial = await getMyFeedback(path, visitorId);
  return <WasThisUsefulForm path={path} kind={kind} initial={initial} />;
}
