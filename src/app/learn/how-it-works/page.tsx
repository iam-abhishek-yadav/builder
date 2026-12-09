import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { LearnTabs } from "@/components/learn-tabs";
import { JsonLd } from "@/components/seo/json-ld";
import { concepts, HOW_IT_WORKS_PATH } from "@/lib/internals/content";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbs } from "@/lib/seo/schema";

export const metadata: Metadata = pageMetadata({
  title: ["How It Works: Interactive Explainers of What Runs Under the Hood", "How It Works: Interactive Explainers"],
  socialTitle: "How it works",
  description:
    "Interactive simulations that show what really happens when code runs. Step through the JavaScript event loop or Kafka's partitions and consumer groups, one action at a time.",
  path: HOW_IT_WORKS_PATH,
});

export default function HowItWorksPage() {
  return (
    <Container className="py-12">
      <JsonLd
        data={breadcrumbs([
          ["Learn", "/learn"],
          ["How it works", HOW_IT_WORKS_PATH],
        ])}
      />
      <LearnTabs active={HOW_IT_WORKS_PATH} />
      <header className="mt-8 max-w-2xl space-y-2 border-b pb-8">
        <Eyebrow>How it works</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">See what runs under the hood</h1>
        <p className="text-muted-foreground">
          Interactive simulations of the machinery behind everyday code. Step through them one action at a time, or
          build your own example and watch it run.
        </p>
      </header>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {concepts.map((c) => (
          <li key={c.slug}>
            <Link
              href={`${HOW_IT_WORKS_PATH}/${c.slug}`}
              className="group flex h-full flex-col rounded-xl border p-5 transition-colors hover:border-foreground/30"
            >
              <span className="text-xs text-muted-foreground">{c.topic}</span>
              <span className="mt-1 flex items-center justify-between gap-2 font-medium">
                {c.name}
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
              <span className="mt-2 flex-1 text-sm text-pretty text-muted-foreground">{c.summary}</span>
              <span className="mt-4 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
                {c.facts.map((f) => (
                  <span key={f}>{f}</span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
