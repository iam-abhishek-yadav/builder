import { auth } from "@clerk/nextjs/server";
import { getSavedNewCount } from "@/lib/contribute/queries";

/** New issues in the viewer's saved repos, shown next to the Saved tab. Reads auth: render in <Suspense>. */
export async function SavedBadge() {
  const { userId } = await auth();
  if (!userId) return null;
  const n = await getSavedNewCount(userId);
  if (!n) return null;
  return (
    <span className="rounded-full bg-foreground px-1.5 text-label leading-4 font-medium text-background tabular-nums">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> new</span>
    </span>
  );
}
