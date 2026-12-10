import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { WasThisUseful } from "@/components/feedback/was-this-useful";
import { QuestionSet } from "@/components/questions/question-set";
import { KafkaVisualizer } from "@/components/internals/kafka-visualizer";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { HOW_IT_WORKS_PATH, kafka } from "@/lib/internals/content";
import { pageMetadata } from "@/lib/seo/metadata";
import { abs, breadcrumbs, learningResource } from "@/lib/seo/schema";

const PATH = `${HOW_IT_WORKS_PATH}/kafka`;
const SUMMARY =
  "Step through how Kafka moves records: keys choose a partition, consumer groups split the partitions, rebalances hand them over, and committed offsets decide what is read again after a crash.";

export const metadata: Metadata = pageMetadata({
  title: [
    "Kafka Visualizer: Partitions, Offsets & Consumer Groups Explained",
    "Kafka Visualizer: Partitions & Consumer Groups",
    "Kafka Visualizer",
  ],
  socialTitle: "Kafka visualizer",
  description:
    "Interactive Kafka visualizer. Watch keys pick partitions, consumer groups split the work, rebalances, committed offsets, and at-least-once replays after a crash.",
  path: PATH,
});

export default function KafkaPage() {
  return (
    <Container className="py-12">
      <JsonLd
        data={[
          learningResource({
            name: "Kafka visualizer: partitions, offsets and consumer groups",
            description: SUMMARY,
            path: PATH,
            resourceType: "Interactive visualization",
            teaches: ["Kafka partitions and keys", "Consumer groups and rebalancing", "Offsets and delivery guarantees"],
            about: ["Apache Kafka", "Distributed systems", "Event streaming", "Message queues"],
            level: "Intermediate",
          }),
          breadcrumbs([
            ["Learn", "/learn"],
            ["How it works", HOW_IT_WORKS_PATH],
            ["Kafka", PATH],
          ]),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "@id": `${abs(PATH)}#faq`,
            mainEntity: kafka.faq.map((f) => ({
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
        <Eyebrow>Distributed systems</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">How Kafka works</h1>
        <p className="text-lg text-pretty text-muted-foreground">{SUMMARY}</p>
        <div className="flex flex-wrap gap-1.5">
          {["Partitions", "Keys", "Offsets", "Consumer groups", "Rebalance", "At-least-once"].map((b) => (
            <Badge key={b} variant="secondary" className="text-xs font-normal">
              {b}
            </Badge>
          ))}
        </div>
      </header>

      <div className="mt-8">
        <KafkaVisualizer />
      </div>

      <div className="mt-14 grid gap-12 border-t pt-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className="max-w-3xl space-y-10">
          <section className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight">A log, not a queue</h2>
            {kafka.intro.map((p, i) => (
              <p key={i} className="leading-7 text-pretty">
                {p}
              </p>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">The moving parts</h2>
            <dl className="space-y-4">
              {kafka.parts.map((p) => (
                <div key={p.name}>
                  <dt className="font-medium">{p.name}</dt>
                  <dd className="mt-1 leading-7 text-pretty text-muted-foreground">{p.text}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">Frequently asked questions</h2>
            {kafka.faq.map((f) => (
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
            {kafka.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </aside>
      </div>
      <div className="max-w-3xl">
        <Suspense fallback={null}>
          <QuestionSet targetType="explainer" targetKey="how-it-works/kafka" />
        </Suspense>
      </div>
      <WasThisUseful path={PATH} kind="internals" />
    </Container>
  );
}
