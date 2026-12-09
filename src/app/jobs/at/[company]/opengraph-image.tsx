import { findCompany } from "@/lib/jobs/landing";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Company jobs on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ company: string }> }) {
  const found = await findCompany((await params).company);
  if (!found) return brandOgImage({ eyebrow: "Jobs", title: "Tech jobs in India and remote" });
  return brandOgImage({
    eyebrow: "Hiring now",
    title: `Jobs at ${found.company}`,
    subtitle: "In India and remote. Checked daily on their careers site.",
    facts: [`${found.n} open ${found.n === 1 ? "role" : "roles"}`],
  });
}
