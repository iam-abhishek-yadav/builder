import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { Bookmark, CalendarCheck, Check, Code2, Rocket, UserRound } from "lucide-react";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a free account to get a study plan, keep your DSA progress, save repos and launch your projects.",
};

/** What an account adds. Everything else on the site stays open without one. */
const perks = [
  { icon: CalendarCheck, title: "A study plan to your interview", body: "Set your interview date and get a day-by-day plan that adapts as you go." },
  { icon: Code2, title: "Track DSA sheets", body: "Mark problems solved on Blind 75 and other sheets, and star the ones to revisit." },
  { icon: Bookmark, title: "Save what you find", body: "Bookmark open source repos and launches to come back to." },
  { icon: Rocket, title: "Launch your projects", body: "Ship to the weekly board and get upvotes and feedback from other engineers." },
  { icon: UserRound, title: "A public builder profile", body: "One link that shows what you've built and launched." },
];

export default function SignUpPage() {
  return (
    <div className="mx-auto grid max-w-5xl items-start gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
      <section className="max-w-md lg:pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Free account, saved progress</h1>
        <p className="mt-3 text-pretty text-muted-foreground">
          The visualizers, sheets, articles, jobs and issues are open to everyone. An account remembers where you are.
        </p>
        <ul className="mt-8 space-y-5">
          {perks.map((p) => (
            <li key={p.title} className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-md border text-brand">
                <p.icon className="size-4" aria-hidden />
              </span>
              <span>
                <span className="block font-medium">{p.title}</span>
                <span className="block text-sm text-muted-foreground">{p.body}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Check className="size-4 text-brand" aria-hidden /> Free. Takes under a minute.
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
