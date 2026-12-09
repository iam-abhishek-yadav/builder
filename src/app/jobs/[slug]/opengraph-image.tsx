import { jobIdFromSlug, levelLabel, roleLabel } from "@/lib/jobs/pages";
import { getJob } from "@/lib/jobs/queries";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Tech job on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const id = jobIdFromSlug((await params).slug);
  const job = id ? await getJob(id) : null;
  if (!job) return brandOgImage({ eyebrow: "Jobs", title: "Tech jobs in India and remote" });
  return brandOgImage({
    eyebrow: `Hiring · ${job.company}`,
    title: job.title,
    subtitle: job.location || (job.remote ? "Remote" : "India"),
    facts: [levelLabel[job.level], roleLabel[job.role], ...(job.remote ? ["Remote"] : []), ...(job.salary ? [job.salary] : [])],
  });
}
