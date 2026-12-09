import { ogContentType, ogSize, staticOgImage } from "@/lib/seo/og";

export const alt = "Launchpad on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default staticOgImage(
  "Launchpad",
  "This week's launches, ranked by builders",
  "Sunday to Saturday. Ship what you build and get feedback from the community.",
);
