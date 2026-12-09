import type { Metadata } from "next";
import { landingMetadata } from "@/lib/jobs/landing";
import { LandingRoute } from "../landing-route";

export async function generateMetadata({ params }: PageProps<"/jobs/in/[place]/[facet]">): Promise<Metadata> {
  const { place, facet } = await params;
  return landingMetadata(place, facet);
}

export default function FacetJobsPage({ params }: PageProps<"/jobs/in/[place]/[facet]">) {
  return <LandingRoute params={params} />;
}
