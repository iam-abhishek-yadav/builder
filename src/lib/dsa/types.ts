/** Fields every visualized algorithm's page needs (server-side content). */
export type AlgorithmInfo = {
  slug: string;
  name: string;
  /** One line for cards and meta descriptions. */
  summary: string;
  complexity: { best: string; average: string; worst: string; space: string };
  /** "How it works" paragraphs. */
  howItWorks: string[];
  whenToUse: string[];
};
