import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { WasThisUseful } from "@/components/feedback/was-this-useful";
import { QuestionSet } from "@/components/questions/question-set";
import { KafkaLagLab } from "@/components/internals/kafka-lag-lab";
import { KafkaVisualizer } from "@/components/internals/kafka-visualizer";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { HOW_IT_WORKS_PATH, kafka } from "@/lib/internals/content";
import { pageMetadata } from "@/lib/seo/metadata";
import { abs, breadcrumbs, learningResource } from "@/lib/seo/schema";

const PATH = `${HOW_IT_WORKS_PATH}/kafka`;
const SUMMARY =
  "Follow records from producer to partition to consumer. Keys choose a partition, consumer groups split the partitions, lag shows who is falling behind, and committed offsets decide what is read again after a crash.";

export const metadata: Metadata = pageMetadata({
  title: [
    "Kafka Visualizer: Partitions, Offsets & Consumer Groups Explained",
    "Kafka Visualizer: Partitions & Consumer Groups",
    "Kafka Visualizer",
  ],
  socialTitle: "Kafka visualizer",
  description:
    "Interactive Kafka visualizer. Watch keys pick partitions, consumer groups split the work, rebalances, consumer lag, committed offsets, and at-least-once replays after a crash.",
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
            teaches: ["Kafka partitions and keys", "Consumer groups and rebalancing", "Offsets, consumer lag and delivery guarantees"],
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
        <h1 className="text-title-sm sm:text-title">How Kafka works</h1>
        <p className="text-lg text-pretty text-muted-foreground">{SUMMARY}</p>
        <div className="flex flex-wrap gap-1.5">
          {["Partitions", "Keys", "Offsets", "Consumer groups", "Lag", "Rebalance", "At-least-once"].map((b) => (
            <Badge key={b} variant="secondary" className="text-xs font-normal">
              {b}
            </Badge>
          ))}
        </div>
      </header>

      <div className="mt-8">
        <KafkaVisualizer />
      </div>

      <div id="lag-lab" className="mt-14 scroll-mt-20 border-t pt-10">
        <KafkaLagLab />
      </div>

      <div className="mt-14 grid gap-12 border-t pt-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className="max-w-3xl min-w-0 space-y-10">
          <section className="space-y-3">
            <h2 className="text-subheading">A log, not a queue</h2>
            {kafka.intro.map((p, i) => (
              <p key={i} className="leading-7 text-pretty">
                {p}
              </p>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="text-subheading">The life of one record</h2>
            <ol className="divide-y border-y">
              {kafka.lifecycle.map((s, i) => (
                <li key={s.name} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2 py-3 sm:grid-cols-[2rem_9rem_minmax(0,1fr)]">
                  <span className="font-mono text-sm text-muted-foreground tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-medium">{s.name}</span>
                  <span className="col-start-2 mt-1 leading-7 text-pretty text-muted-foreground sm:col-start-3 sm:mt-0">{s.text}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="space-y-4">
            <h2 className="text-subheading">The moving parts</h2>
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
            <h2 className="text-subheading">When you commit decides what a crash does</h2>
            <p className="leading-7 text-pretty">
              Kafka never knows whether your handler finished. It only knows the offsets you commit. The order of those two steps picks your delivery
              guarantee.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <caption className="sr-only">Delivery guarantees by commit order</caption>
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">Guarantee</th>
                    <th scope="col" className="py-2 pr-4 font-medium">How</th>
                    <th scope="col" className="py-2 pr-4 font-medium">After a crash</th>
                    <th scope="col" className="py-2 font-medium">Good for</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {kafka.semantics.map((s) => (
                    <tr key={s.name} className="align-top">
                      <th scope="row" className="py-2.5 pr-4 font-medium whitespace-nowrap">{s.name}</th>
                      <td className="py-2.5 pr-4">{s.how}</td>
                      <td className="py-2.5 pr-4 text-muted-foreground">{s.crash}</td>
                      <td className="py-2.5 text-muted-foreground">{s.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground">
              The &ldquo;Crash before commit&rdquo; scenario above shows the at-least-once case: watch the records marked &ldquo;again&rdquo;.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-subheading">Frequently asked questions</h2>
            {kafka.faq.map((f) => (
              <div key={f.q}>
                <h3 className="font-medium">{f.q}</h3>
                <p className="mt-1 leading-7 text-pretty text-muted-foreground">{f.a}</p>
              </div>
            ))}
          </section>
        </article>

        <aside className="min-w-0 space-y-3 lg:sticky lg:top-20 lg:self-start">
          <h2 className="text-subheading">Rules to remember</h2>
          <ol className="list-decimal space-y-2 rounded-lg border p-5 pl-9 text-sm leading-6">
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
