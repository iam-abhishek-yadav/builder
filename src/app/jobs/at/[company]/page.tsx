import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JobsLanding } from "@/components/jobs/jobs-landing";
import { companyFaqs, companyMetadata, findCompany, otherCompanies } from "@/lib/jobs/landing";
import { companyPath } from "@/lib/jobs/pages";
import { jobsHref } from "@/lib/jobs/params";
import { LandingSkeleton } from "../../in/[place]/landing-route";

export async function generateMetadata({ params }: PageProps<"/jobs/at/[company]">): Promise<Metadata> {
  return companyMetadata((await params).company);
}

export default function CompanyJobsPage({ params }: PageProps<"/jobs/at/[company]">) {
  return (
    <Suspense fallback={<LandingSkeleton />}>
      <CompanyJobs params={params} />
    </Suspense>
  );
}

async function CompanyJobs({ params }: { params: PageProps<"/jobs/at/[company]">["params"] }) {
  const found = await findCompany((await params).company);
  // Companies with no open roles have no page; their jobs' pages still link here, and 404 is honest.
  if (!found) notFound();
  const { company, n } = found;
  const [others, faqs] = await Promise.all([otherCompanies(company), companyFaqs(company)]);
  return (
    <JobsLanding
      eyebrow="Hiring now"
      heading={`Jobs at ${company}`}
      intro={`${n.toLocaleString("en-IN")} open tech ${n === 1 ? "role" : "roles"} at ${company} in India and remote. We check ${company}'s careers site every day and drop roles once they close. You apply directly on their site.`}
      trail={[[company, companyPath(company)]]}
      filters={{ company }}
      boardHref={jobsHref({ q: company })}
      groups={[{ title: "Other companies hiring", links: others }]}
      faqs={faqs}
    />
  );
}
