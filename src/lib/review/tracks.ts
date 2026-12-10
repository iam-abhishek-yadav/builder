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
    skills: [...coreDsa, "System design", "APIs", "Databases", "Caching", "Scalability", "Distributed systems", "Messaging"],
  },
  {
    slug: "frontend",
    name: "Frontend interview",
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
      return { slug: t.slug, name: t.name, percent: Math.round(total / skills.length), practised, skills: skills.length };
    })
    .filter((t): t is NonNullable<typeof t> => t !== null);
}
