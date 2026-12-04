/**
 * Open source programs for students and new contributors. Hand-written: timings are the
 * usual pattern, not this year's dates. Each card links to the official site for those.
 * Review once a year (or when a program announces changes).
 */
export type Program = {
  name: string;
  url: string;
  organizer: string;
  /** One line: what you do. */
  summary: string;
  who: string;
  /** Usual timing; months are typical, not guaranteed. */
  timing: string;
  /** Months (1–12) when applications usually open, for the "applying soon" badge. */
  applyMonths: number[];
  paid: string;
  tags: ("paid" | "students" | "beginner" | "india" | "remote" | "mentored")[];
};

export const programs: Program[] = [
  {
    name: "Google Summer of Code",
    url: "https://summerofcode.withgoogle.com",
    organizer: "Google",
    summary: "Work on a 12+ week project with an open source organization, guided by its mentors.",
    who: "Students and beginners to open source, 18+",
    timing: "Organizations announced around February; contributor applications around March–April; coding from about June.",
    applyMonths: [2, 3, 4],
    paid: "Stipend, scaled by country",
    tags: ["paid", "mentored", "remote", "beginner"],
  },
  {
    name: "Hacktoberfest",
    url: "https://hacktoberfest.com",
    organizer: "DigitalOcean",
    summary: "Open pull requests to participating projects during October.",
    who: "Anyone, including first-time contributors",
    timing: "Every October; sign up from late September.",
    applyMonths: [9, 10],
    paid: "Unpaid; digital rewards",
    tags: ["beginner", "remote"],
  },
  {
    name: "Outreachy",
    url: "https://www.outreachy.org",
    organizer: "Software Freedom Conservancy",
    summary: "Paid 3-month internships in open source and open science, for people underrepresented in tech.",
    who: "People facing underrepresentation or discrimination in tech; check eligibility",
    timing: "Two cohorts a year (May–August and December–March); initial applications open months earlier.",
    applyMonths: [1, 2, 8, 9],
    paid: "Paid internship",
    tags: ["paid", "mentored", "remote", "beginner"],
  },
  {
    name: "LFX Mentorship",
    url: "https://mentorship.lfx.linuxfoundation.org",
    organizer: "Linux Foundation",
    summary: "Mentored projects in CNCF, Hyperledger and other Linux Foundation communities.",
    who: "Students and early-career developers",
    timing: "Usually three terms a year (spring, summer, fall); each opens applications a few weeks before.",
    applyMonths: [1, 2, 5, 8],
    paid: "Stipend",
    tags: ["paid", "mentored", "remote"],
  },
  {
    name: "GirlScript Summer of Code",
    url: "https://gssoc.girlscript.tech",
    organizer: "GirlScript Foundation",
    summary: "A months-long contribution program run in India, with a leaderboard and many beginner-friendly projects.",
    who: "Students and beginners, open to all",
    timing: "Registrations usually in spring; contributions over the summer.",
    applyMonths: [3, 4, 5],
    paid: "Unpaid; certificates and swag",
    tags: ["beginner", "india", "students", "remote"],
  },
  {
    name: "Code for GovTech (C4GT)",
    url: "https://codeforgovtech.in",
    organizer: "Samagra and partners",
    summary: "Contribute to digital public goods used in Indian government and social-sector platforms.",
    who: "Students and developers in India",
    timing: "Mentoring program usually runs over the summer; check the site for this year's cohort.",
    applyMonths: [4, 5],
    paid: "Stipend for selected contributors",
    tags: ["paid", "mentored", "india"],
  },
  {
    name: "MLH Fellowship",
    url: "https://fellowship.mlh.io",
    organizer: "Major League Hacking",
    summary: "A 12-week remote program contributing to open source in small pods with a mentor.",
    who: "Students and recent grads",
    timing: "Several batches a year; applications are rolling.",
    applyMonths: [],
    paid: "Stipend (need-based)",
    tags: ["mentored", "students", "remote"],
  },
  {
    name: "Season of KDE",
    url: "https://season.kde.org",
    organizer: "KDE",
    summary: "Mentored projects across KDE's desktop apps and libraries.",
    who: "Anyone, especially new contributors",
    timing: "Usually January to March; applications around December.",
    applyMonths: [12],
    paid: "Unpaid; KDE swag",
    tags: ["mentored", "beginner", "remote"],
  },
];

export const programTagLabels: Record<Program["tags"][number], string> = {
  paid: "Paid",
  students: "Students",
  beginner: "Beginner-friendly",
  india: "India",
  remote: "Remote",
  mentored: "Mentored",
};
