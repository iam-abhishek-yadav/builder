import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { Check } from "lucide-react";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a free account to keep your DSA progress, review daily, save repos and launch your projects.",
};

/** What an account adds. Everything else on the site stays open without one. */
const perks = [
  { title: "A five-minute daily review", body: "Questions on what you've read and solved, and a readiness score for each interview track." },
  { title: "Track DSA sheets", body: "Mark problems solved on Blind 75 and other sheets, and star the ones to revisit." },
  { title: "Save what you find", body: "Bookmark open source repos and launches to come back to." },
  { title: "Launch your projects", body: "Ship to the weekly board and get upvotes and feedback from other engineers." },
  { title: "A public builder profile", body: "One link that shows what you've built and launched." },
];

export default function SignUpPage() {
  return (
    <div className="mx-auto grid max-w-5xl items-start gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
      <section className="max-w-md lg:pt-6">
        <h1 className="text-title-sm sm:text-title">Free account, saved progress</h1>
        <p className="mt-3 text-pretty text-muted-foreground">
          The visualizers, sheets, articles, jobs and issues are open to everyone. An account remembers where you are.
        </p>
        <ul className="mt-8 divide-y border-y">
          {perks.map((p) => (
            <li key={p.title} className="py-3">
              <span className="block font-medium">{p.title}</span>
              <span className="block text-sm text-muted-foreground">{p.body}</span>
            </li>
          ))}
        </ul>
        <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Check className="size-4 text-success" aria-hidden /> Free. Takes under a minute.
        </p>
      </section>
      <div className="flex justify-center max-lg:-order-1 lg:justify-end">
        <Suspense>
          <SignUp />
        </Suspense>
      </div>
    </div>
  );
}
