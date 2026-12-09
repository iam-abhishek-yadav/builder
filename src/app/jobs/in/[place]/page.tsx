import type { Metadata } from "next";
import { landingMetadata } from "@/lib/jobs/landing";
import { LandingRoute } from "./landing-route";

export async function generateMetadata({ params }: PageProps<"/jobs/in/[place]">): Promise<Metadata> {
  return landingMetadata((await params).place);
}

export default function PlaceJobsPage({ params }: PageProps<"/jobs/in/[place]">) {
  return <LandingRoute params={params} />;
}
