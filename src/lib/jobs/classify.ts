import type { JobLevel, JobRole } from "@/db/schema";

/** Filterable Indian cities. Keys are stored in job.cities. */
export const jobCities = [
  { key: "bengaluru", label: "Bengaluru", re: /\b(bengaluru|bangalore)\b/i },
  { key: "hyderabad", label: "Hyderabad", re: /\bhyderabad\b/i },
  { key: "pune", label: "Pune", re: /\bpune\b/i },
  { key: "mumbai", label: "Mumbai", re: /\b(mumbai|thane)\b/i },
  { key: "delhi-ncr", label: "Delhi NCR", re: /\b(delhi|gurgaon|gurugram|noida|ncr|faridabad)\b/i },
  { key: "chennai", label: "Chennai", re: /\bchennai\b/i },
  { key: "kolkata", label: "Kolkata", re: /\bkolkata\b/i },
  { key: "ahmedabad", label: "Ahmedabad", re: /\bahmedabad\b/i },
] as const;
export type JobCityKey = (typeof jobCities)[number]["key"] | "india";

export const jobRoles: { key: JobRole; label: string }[] = [
  { key: "software", label: "Software engineering" },
  { key: "backend", label: "Backend" },
  { key: "frontend", label: "Frontend" },
  { key: "fullstack", label: "Full stack" },
  { key: "mobile", label: "Mobile" },
  { key: "devops", label: "DevOps & infra" },
  { key: "data-ml", label: "Data & ML" },
  { key: "security", label: "Security" },
  { key: "qa", label: "QA & testing" },
  { key: "design", label: "Design" },
  { key: "product", label: "Product" },
];

export const jobLevels: { key: JobLevel; label: string }[] = [
  { key: "intern", label: "Internship" },
  { key: "entry", label: "Fresher / 0–2 yrs" },
  { key: "mid", label: "Mid level" },
  { key: "senior", label: "Senior & lead" },
];

/**
 * Buckets for the fewest years of experience a posting asks for. Internships and entry-level roles
 * that don't say count as 0–1; other roles that don't say match no bucket.
 */
export const jobExperience = [
  { key: "0-1", label: "0–1 yrs", min: 0, max: 1 },
  { key: "2-3", label: "2–3 yrs", min: 2, max: 3 },
  { key: "4-5", label: "4–5 yrs", min: 4, max: 5 },
  { key: "6-plus", label: "6+ yrs", min: 6, max: null },
] as const;
export type JobExperienceKey = (typeof jobExperience)[number]["key"];

// Words in titles that mention "engineer" etc. but aren't builder roles.
const NOT_TECH =
  /\b(sales|pre-?sales|solutions?|support|customer|field|account|recruit\w*|talent|legal|counsel|finance|financial|accountant|marketing|hr|people|civil|mechanical|electrical|chemical|hardware|manufacturing|facilities|technician|business analyst|investigat\w*|collections?|gtm|go-to-market|consulting|technical services|business development|partnerships?|procurement|compliance|logistics|supply chain|planner|purchas\w*|plant|manufactur\w*|production planning|automotive|vehicle|powertrain|homologation|asic|vlsi|rtl|silicon|ecu|mechanics?|power systems?|e-?axle|brakes?|motorcycle|calibration|hw|requirements? engineer|order management|operations and engineering)\b/i;

// Order matters: the first match wins.
const ROLE_RULES: [JobRole, RegExp][] = [
  ["fullstack", /\bfull[\s-]?stack\b/i],
  ["mobile", /\b(android|ios|mobile|flutter|react native)\b/i],
  ["frontend", /\b(front[\s-]?end|react|angular|ui engineer|web developer)\b/i],
  ["devops", /\b(devops|sre|site reliability|infrastructure|platform engineer|cloud engineer|production engineer|kubernetes)\b/i],
  // Before data-ml, so "AI Product Manager" is Product.
  ["design", /\b(product designer|ux|ui\/ux|ui designer|interaction designer|design engineer)\b/i],
  ["product", /\b(product manager|product owner|product management)\b/i],
  [
    "data-ml",
    /\b(data (scientist|engineer|analyst)|machine learning|ml|ai|deep learning|nlp|computer vision|llm|research (engineer|scientists?|sciences?)|applied (scientists?|sciences?)|analytics engineer|mlops)\b/i,
  ],
  ["security", /\b(security (engineer|analyst|researcher)|appsec|application security|penetration|offensive security|detection engineer)\b/i],
  ["qa", /\b(qa|sdet|test (automation )?engineer|quality (assurance|engineer)|automation tester)\b/i],
  ["backend", /\b(back[\s-]?end|java|golang|python|node\.?js|api engineer|distributed systems)\b/i],
  ["software", /\b(software|engineer(ing)?|developer|sde|swe|programmer|member of technical staff|mts)\b/i],
];

// Unambiguous builder words: they beat NOT_TECH ("Software Engineer, Financial Infrastructure").
const STRONG_TECH =
  /\b(software|developer|sde|swe|programmer|(front|back)[\s-]?end (engineer|developer)|full[\s-]?stack|devops|sre|site reliability|data (scientist|engineer)|machine learning|android|ios|applied scientist|research scientist|business intelligence engineer|product manager\s*[-–,]?\s*tech(nical)?)\b/i;

/** The builder role for a job title, or null when it isn't a tech role. */
export function classifyRole(rawTitle: string): JobRole | null {
  // Some companies join title parts with underscores ("IN_Bosch_Manufacturing…"), which \b can't split.
  const title = rawTitle.replace(/_/g, " ");
  // "Sales Engineer", "Customer Support Engineer", "GTM Manager, AI Services"…
  if (NOT_TECH.test(title) && !STRONG_TECH.test(title)) return null;
  for (const [role, re] of ROLE_RULES) if (re.test(title)) return role;
  return null;
}

/**
 * Seniority from the title, with the provider's employment type as a hint for internships. When the
 * title says nothing about seniority, the years of experience the description asks for decide it.
 */
export function classifyLevel(title: string, employmentType = "", years: number | null = null): JobLevel {
  const level = levelFromTitle(title, employmentType);
  if (level !== "mid" || years === null || MID_WORDS.test(title)) return level;
  if (years <= 1) return "entry";
  if (years >= 6) return "senior";
  return "mid";
}

/** Titles that say mid level outright, so experience shouldn't move them. */
const MID_WORDS = /\b(mid|intermediate|(engineer|developer|sde|swe)[\s-]?(ii|2))\b/i;

function levelFromTitle(title: string, employmentType: string): JobLevel {
  if (/\b(intern(ship)?|trainee|apprentice(ship)?)\b/i.test(title) || /intern/i.test(employmentType)) return "intern";
  // Explicit early-career wording wins…
  if (/\b(new grad(uate)?|graduate|fresher|freshers|entry[\s-]?level|junior|jr\.?|campus|early career|university|associate (software|engineer|developer))\b/i.test(title)) {
    return "entry";
  }
  // …then seniority words, so "Senior Software Engineer I" is senior…
  if (/\b(senior|sr\.?|staff|principal|lead|head|director|architect|distinguished|vp)\b/i.test(title)) return "senior";
  // …then grade suffixes: "Engineer I" / "SDE 1" is entry, "III"/"IV" senior.
  if (/\b(engineer|developer|sde|swe|scientist|analyst|designer|manager)[\s-]?(i|1)\b/i.test(title)) return "entry";
  if (/\b(manager)\b/i.test(title) || /\b(engineer|developer|sde|swe|scientist|analyst|designer)[\s-]?(iii|iv|3|4)\b/i.test(title)) {
    return "senior";
  }
  return "mid";
}

/**
 * Where a job is open to someone in India. `cities` holds matched city keys (plus
 * "india" for any Indian location); `remote` is true only for remote roles that
 * India can apply to: worldwide, APAC/Asia, India, or plain "Remote" with no other
 * country named.
 */
export function classifyLocation(input: { text: string; remote: boolean; countries?: string[] }) {
  const text = input.text;
  const cities: JobCityKey[] = jobCities.filter((c) => c.re.test(text)).map((c) => c.key);
  const inIndia = cities.length > 0 || /\bindia\b/i.test(text) || (input.countries ?? []).some((c) => /^(in|ind|india)$/i.test(c.trim()));
  if (inIndia) cities.push("india");

  const isRemote = input.remote || /\bremote\b/i.test(text);
  let remote = false;
  if (isRemote) {
    if (/\b(india|apac|asia|global|worldwide|anywhere)\b/i.test(text)) remote = true;
    else {
      // Plain "Remote" (nothing but remote-ish words) with no non-Indian country on record.
      const rest = text.replace(/\b(remote|hybrid|work from home|wfh|first|only)\b/gi, "").replace(/[\s,;:()\-–/|]+/g, "");
      const foreign = (input.countries ?? []).some((c) => c.trim() && !/^(in|ind|india)$/i.test(c.trim()));
      remote = rest === "" && !foreign;
    }
  }
  return { cities, remote, eligible: inIndia || remote };
}
