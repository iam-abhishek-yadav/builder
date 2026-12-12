/**
 * Readiness tracks. A track's score is the average mastery of its skills, counting only skills
 * the site has questions for, so a track never asks for something nobody can practise yet.
 * Skill names match case-insensitively. Client-safe.
 */

const coreDsa = ["Hash map", "Two pointers", "Sliding window", "Binary search", "Stack", "Tree DFS", "Graph BFS/DFS", "Dynamic programming"];

export const tracks = [
  {
    slug: "dsa",
    name: "DSA interview",
    goal: "DSA interviews",
    skills: [
      ...coreDsa,
      "Linked list pointers",
      "Tree BFS",
      "Topological sort",
      "Union-find",
      "Heap",
      "Intervals",
      "Backtracking",
      "Greedy",
      "Bit manipulation",
      "Trie",
      "Matrix traversal",
      "Prefix sums",
      "Sorting",
    ],
  },
  {
    slug: "backend",
    name: "Backend interview",
    goal: "backend interviews",
    skills: [...coreDsa, "System design", "APIs", "Databases", "Caching", "Scalability", "Distributed systems", "Messaging"],
  },
  {
    slug: "frontend",
    name: "Frontend interview",
    goal: "frontend interviews",
    skills: [...coreDsa.slice(0, 5), "Event loop", "JavaScript", "Browser", "Web performance"],
  },
] as const;

export type SkillScore = { skill: string; percent: number; cards: number };

export function trackReadiness(scores: SkillScore[], availableSkills: Set<string>) {
  const bySkill = new Map(scores.map((s) => [s.skill.toLowerCase(), s]));
  return tracks
    .map((t) => {
      const skills = t.skills.filter((s) => availableSkills.has(s.toLowerCase()));
      if (skills.length === 0) return null;
      const total = skills.reduce((n, s) => n + (bySkill.get(s.toLowerCase())?.percent ?? 0), 0);
      const practised = skills.filter((s) => bySkill.has(s.toLowerCase())).length;
      const topSkills = skills
        .map((s) => bySkill.get(s.toLowerCase()))
        .filter((s): s is SkillScore => s !== undefined && s.percent > 0)
        .sort((a, b) => b.percent - a.percent)
        .slice(0, 3)
        .map((s) => ({ skill: s.skill, percent: s.percent }));
      return { slug: t.slug, name: t.name, goal: t.goal, percent: Math.round(total / skills.length), practised, skills: skills.length, topSkills };
    })
    .filter((t): t is NonNullable<typeof t> => t !== null);
}

export type TrackSlug = (typeof tracks)[number]["slug"];

export const getTrack = (slug: string) => tracks.find((t) => t.slug === slug);

/** Below this, a share card reads "working toward" instead of leading with a small number. */
export const READY_HEADLINE_MIN = 40;

/**
 * The share card's line. `who` is "I'm" on the card (the sharer's own post) and the builder's
 * name on the page: "I'm 72% ready for backend interviews", or "Priya is working toward backend
 * interviews" while the score is still low.
 */
export function readinessHeadline(percent: number, goal: string, who = "I'm") {
  const is = who === "I'm" ? "I'm" : `${who} is`;
  return percent >= READY_HEADLINE_MIN ? `${is} ${percent}% ready for ${goal}` : `${is} working toward ${goal}`;
}

/** What the post says next to the card. */
export const shareText = (percent: number, goal: string) =>
  `${readinessHeadline(percent, goal)}. I track it with a daily review on Builder One Stop. How ready are you?`;
