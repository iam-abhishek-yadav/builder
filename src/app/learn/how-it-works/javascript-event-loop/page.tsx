import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { WasThisUseful } from "@/components/feedback/was-this-useful";
import { QuestionSet } from "@/components/questions/question-set";
import { EventLoopVisualizer } from "@/components/internals/event-loop-visualizer";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { eventLoop, HOW_IT_WORKS_PATH } from "@/lib/internals/content";
import { pageMetadata } from "@/lib/seo/metadata";
import { abs, breadcrumbs, learningResource } from "@/lib/seo/schema";

const PATH = `${HOW_IT_WORKS_PATH}/javascript-event-loop`;
const SUMMARY =
  "Step through how the browser runs JavaScript: the call stack, Web APIs, the microtask and task queues, and rendering. Pick an example or build your own from blocks.";

export const metadata: Metadata = pageMetadata({
  title: [
    "JavaScript Event Loop Visualizer: Call Stack, Microtasks & Task Queue",
    "JavaScript Event Loop Visualizer: Microtasks vs Tasks",
    "JavaScript Event Loop Visualizer",
  ],
  socialTitle: "JavaScript event loop visualizer",
  description:
    "Interactive JavaScript event loop visualizer. Watch the call stack, Web APIs, microtask queue, task queue and requestAnimationFrame step by step, with your own code.",
  path: PATH,
});

export default function EventLoopPage() {
  return (
    <Container className="py-12">
      <JsonLd
        data={[
          learningResource({
            name: "JavaScript event loop visualizer",
            description: SUMMARY,
            path: PATH,
            resourceType: "Interactive visualization",
            teaches: ["JavaScript event loop", "Microtasks and macrotasks", "Promises and async/await"],
            about: ["JavaScript", "Event loop", "Asynchronous programming", "Web browsers"],
            level: "Intermediate",
          }),
          breadcrumbs([
            ["Learn", "/learn"],
            ["How it works", HOW_IT_WORKS_PATH],
            ["JavaScript event loop", PATH],
          ]),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "@id": `${abs(PATH)}#faq`,
            mainEntity: eventLoop.faq.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
        ]}
      />
      <Link href={HOW_IT_WORKS_PATH} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> How it works
      </Link>

      <header className="mt-8 max-w-3xl space-y-3">
        <Eyebrow>JavaScript</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">The JavaScript event loop</h1>
        <p className="text-lg text-pretty text-muted-foreground">{SUMMARY}</p>
        <div className="flex flex-wrap gap-1.5">
          {["Call stack", "Web APIs", "Microtasks", "Tasks", "requestAnimationFrame", "async / await"].map((b) => (
            <Badge key={b} variant="secondary" className="text-xs font-normal">
              {b}
            </Badge>
          ))}
        </div>
      </header>

      <div className="mt-8">
        <EventLoopVisualizer />
      </div>

      <div className="mt-14 grid gap-12 border-t pt-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className="max-w-3xl space-y-10">
          <section className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight">How the event loop works</h2>
            {eventLoop.intro.map((p, i) => (
              <p key={i} className="leading-7 text-pretty">
                {p}
              </p>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">The moving parts</h2>
            <dl className="space-y-4">
              {eventLoop.parts.map((p) => (
                <div key={p.name}>
                  <dt className="font-medium">{p.name}</dt>
                  <dd className="mt-1 leading-7 text-pretty text-muted-foreground">{p.text}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">Frequently asked questions</h2>
            {eventLoop.faq.map((f) => (
              <div key={f.q}>
                <h3 className="font-medium">{f.q}</h3>
                <p className="mt-1 leading-7 text-pretty text-muted-foreground">{f.a}</p>
              </div>
            ))}
          </section>
        </article>

        <aside className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">Rules to remember</h2>
          <ol className="list-decimal space-y-2 rounded-xl border p-5 pl-9 text-sm leading-6">
            {eventLoop.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </aside>
      </div>
      <div className="max-w-3xl">
        <Suspense fallback={null}>
          <QuestionSet targetType="explainer" targetKey="how-it-works/javascript-event-loop" />
        </Suspense>
      </div>
      <WasThisUseful path={PATH} kind="internals" />
    </Container>
  );
}
