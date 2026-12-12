import { z } from "zod";
import { canonicalSkill } from "@/lib/skills";

const optionalUrl = z
  .union([z.literal(""), z.url({ protocol: /^https?$/, error: "Enter a valid http(s) URL" })])
  .transform((v) => v || null);

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .max(80, "At most 80 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes only");

/**
 * "article": a full Markdown write-up hosted here.
 * "link": only a name, company, tags and a link to the original (e.g. someone else's case study).
 */
export const articleFormats = ["article", "link"] as const;
export type ArticleFormat = (typeof articleFormats)[number];

export const articleSchema = z
  .object({
    format: z.enum(articleFormats).catch("article"),
    title: z.string().trim().min(5, "At least 5 characters").max(120, "At most 120 characters"),
    slug: slug.or(z.literal("")),
    summary: z.string().trim().max(300, "At most 300 characters"),
    topicId: z.uuid({ error: "Pick a topic" }),
    tags: z
      .string()
      .transform((v) => [...new Set(v.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))])
      .pipe(z.array(z.string().max(24, "Each tag must be 24 characters or fewer")).max(8, "Up to 8 tags")),
    skills: z
      .string()
      .transform((v) => v.split(",").map((t) => t.trim()).filter(Boolean))
      .pipe(z.array(z.string().refine((s) => canonicalSkill(s) !== null, "Pick skills from the list")).max(4, "Up to 4 skills"))
      .transform((list) => [...new Set(list.map((s) => canonicalSkill(s)!))]),
    body: z.string().trim().max(200_000, "Article is too long"),
    sourceUrl: optionalUrl,
    sourceName: z.string().trim().max(80).transform((v) => v || null),
    featured: z.string().optional().transform((v) => v === "on"),
  })
  .superRefine((a, ctx) => {
    if (a.format === "link") {
      if (!a.sourceUrl) ctx.addIssue({ code: "custom", path: ["sourceUrl"], message: "Link to the original article" });
      if (!a.sourceName) ctx.addIssue({ code: "custom", path: ["sourceName"], message: "Name the company" });
    } else {
      if (a.summary.length < 20) ctx.addIssue({ code: "custom", path: ["summary"], message: "At least 20 characters" });
      if (a.body.length < 50) ctx.addIssue({ code: "custom", path: ["body"], message: "Write at least a few sentences" });
    }
  })
  // Link-only entries keep no content of their own.
  .transform((a) => (a.format === "link" ? { ...a, summary: "", body: "" } : a));

export type ArticleInput = z.input<typeof articleSchema>;

export const topicSchema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(40, "At most 40 characters"),
  slug: slug.or(z.literal("")),
  description: z.string().trim().max(200, "At most 200 characters"),
  position: z.coerce.number().int().min(0).max(10_000).catch(0),
});

export type TopicInput = z.input<typeof topicSchema>;
