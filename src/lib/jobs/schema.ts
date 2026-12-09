import { jobCities } from "./classify";
import { markdownToHtml } from "./description";
import { jobPath } from "./pages";
import { JOB_MAX_AGE_DAYS, type JobDetail } from "./queries";
import { abs } from "@/lib/seo/schema";

const cityLabel = Object.fromEntries(jobCities.map((c) => [c.key, c.label]));

/**
 * schema.org JobPosting, for Google for Jobs. Only for open jobs with a description: Google
 * requires the full text, and a closed job must not carry the markup.
 * https://developers.google.com/search/docs/appearance/structured-data/job-posting
 */
export function jobPostingSchema(job: JobDetail) {
  if (!job.description || !job.listed) return null;
  const cities = job.cities.filter((c) => c !== "india" && cityLabel[c]);
  const onSite = cities.length > 0 || job.cities.includes("india");
  if (!onSite && !job.remote) return null;

  const posted = new Date(job.postedAt);
  // We stop listing a job JOB_MAX_AGE_DAYS after it was posted, unless it has a later deadline.
  const validThrough = job.deadline ? new Date(job.deadline) : new Date(posted.getTime() + JOB_MAX_AGE_DAYS * 86_400_000);
  const country = { "@type": "Country", name: "India" };

  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: markdownToHtml(job.description),
    url: abs(jobPath(job)),
    identifier: { "@type": "PropertyValue", name: job.company, value: job.externalId ?? job.id },
    datePosted: posted.toISOString(),
    validThrough: validThrough.toISOString(),
    ...(job.level === "intern" ? { employmentType: "INTERN" } : {}),
    hiringOrganization: { "@type": "Organization", name: job.company },
    ...(onSite
      ? {
          jobLocation: (cities.length ? cities : [null]).map((c) => ({
            "@type": "Place",
            address: { "@type": "PostalAddress", ...(c ? { addressLocality: cityLabel[c] } : {}), addressCountry: "IN" },
          })),
        }
      : {}),
    ...(job.remote ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: country } : {}),
    ...(job.experienceYears !== null
      ? {
          experienceRequirements:
            job.experienceYears === 0
              ? "no requirements"
              : { "@type": "OccupationalExperienceRequirements", monthsOfExperience: job.experienceYears * 12 },
        }
      : {}),
    directApply: false,
  };
}
