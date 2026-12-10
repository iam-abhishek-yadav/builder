/**
 * Job descriptions arrive as provider HTML. We keep them as Markdown: react-markdown never renders
 * raw HTML, so a posting can't inject markup into our pages, and the text stays easy to scan.
 */

/** Longest description kept, in characters. Real postings are well under this. */
const MAX_LENGTH = 20_000;

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  bull: "•",
  middot: "·",
  rarr: "→",
  trade: "™",
  reg: "®",
  copy: "©",
  rupee: "₹",
};

export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

const stripTags = (s: string) => s.replace(/<[^>]*>/g, "");
/** Text inside one block: tags dropped, whitespace collapsed. */
const inline = (s: string) => stripTags(s).replace(/\s+/g, " ").trim();
/** Characters that would start Markdown syntax at the beginning of a line. */
const escapeLineStart = (line: string) => line.replace(/^(\s*)([#>]|[-+*](?=\s)|\d+[.)](?=\s))/, "$1\\$2");

/** Converts a posting's HTML to Markdown: headings, lists, paragraphs, bold and links. Null when empty. */
export function htmlToMarkdown(html: string | null | undefined): string | null {
  if (!html?.trim()) return null;
  let s = html;
  // Greenhouse sends the HTML entity-escaped ("&lt;p&gt;").
  if (!/<[a-z]/i.test(s) && /&lt;[a-z/]/i.test(s)) s = decodeEntities(s);

  s = s
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|head|iframe|svg)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/\r/g, "");

  // Plain text with line breaks (no tags at all): keep its lines.
  if (!/<[a-z]/i.test(s)) return finish(decodeEntities(s).split("\n").map(escapeLineStart).join("\n"));

  s = s
    // Inline marks first, so list items and headings keep them.
    .replace(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, text: string) => {
      const t = inline(text);
      const url = decodeEntities(href).trim();
      if (!t) return "";
      return /^https?:\/\//i.test(url) && t !== url ? `[${t.replace(/[[\]]/g, "")}](${url.replace(/[()\s]/g, encodeURIComponent)})` : t;
    })
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, _tag, text: string) => {
      const t = inline(text);
      return t ? ` **${t}** ` : " ";
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi, (_, text: string) => {
      const t = inline(text).replace(/\*\*/g, "");
      return t ? `\n\n### ${t}\n\n` : "\n\n";
    })
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, text: string) => {
      const t = inline(text.replace(/\n/g, " "));
      return t ? `\n- ${t}\n` : "";
    })
    .replace(/<\/?(p|div|ul|ol|section|article|table|tr|blockquote|header|footer)\b[^>]*>/gi, "\n\n")
    .replace(/<\/?(td|th)\b[^>]*>/gi, " ");

  const text = decodeEntities(stripTags(s));
  const lines = text.split("\n").map((line) => {
    const l = line.replace(/[ \t ]+/g, " ").trim();
    // Our own list/heading markers stay; anything else that looks like syntax is escaped.
    return /^(- |### )/.test(l) ? l : escapeLineStart(l);
  });
  return finish(lines.join("\n"));
}

function finish(md: string): string | null {
  const out = md
    .replace(/[ \t]+\n/g, "\n")
    // A bold run that is a whole line reads as a heading.
    .replace(/^\*\*([^*\n]{2,80}?):?\*\*$/gm, "### $1")
    .replace(/\n{3,}/g, "\n\n")
    // Consecutive list items form one tight list.
    .replace(/^(- .*)\n\n(?=- )/gm, "$1\n")
    // A list item followed by a paragraph needs a blank line between them.
    .replace(/^(- .*)\n(?!- |\n)/gm, "$1\n\n")
    .trim();
  if (!out) return null;
  return out.length > MAX_LENGTH ? `${out.slice(0, out.lastIndexOf("\n", MAX_LENGTH))}\n\n…` : out;
}

/** The first `max` characters of a description as one plain line, for meta descriptions. */
export function plainExcerpt(md: string, max = 300) {
  const text = md
    .replace(/^### .*$/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*\\]/g, "")
    .replace(/^- /gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, text.lastIndexOf(" ", max))}…` : text;
}

const EXPERIENCE =
  /\b(?:at\s+least\s+|minimum\s+(?:of\s+)?|min\.?\s+)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?:\.\d)?\s*(?:\+|plus)?\s*(?:(?:-|–|—|to)\s*\d{1,2}\s*\+?\s*)?(?:or\s+more\s+)?(?:years?|yrs?)\b['’]?(?:\s+(?:of|in))?(?:\s+[\w/&,+#.-]+){0,6}?\s+(?:experience|exposure)\b/gi;

const WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** Words that still describe overall experience: "6 years of professional software development experience". */
const GENERAL =
  /^(?:(?:of|in|total|overall|relevant|professional|non[\s-]?internship|industry|work(?:ing)?|full[\s-]?time|hands[\s-]?on|practical|proven|post[\s-]?graduat\w*|related|technical|tech|it|engineering|software|development|developer|programming|coding|commercial|combined|progressive|prior|previous|similar|equivalent|the|a|an|and|or|as|with|on|demonstrated|solid|strong|field|fields|domain|role|roles|position|software engineer\w*|engineer\w*|develop\w*|computer science|cs|this|space|area|years?)\s*)*$/i;
/** Experience of leading people, which comes on top of the engineering years, not instead of them. */
const MANAGING = /\b(manag\w*|leadership|leading|lead(?:ing)? (?:a )?teams?|supervis\w*|mentor\w*|people)\b/i;
/** Lines that list nice-to-haves, not the bar. */
const PREFERRED = /\b(prefer\w*|nice[\s-]to[\s-]have|bonus|ideal(?:ly)?|desir\w*|plus\b|advantage\w*|good to have)\b/i;

/**
 * Years of experience the posting asks for ("3+ years of experience", "2–4 yrs of backend
 * experience"), or null when it doesn't say. Overall experience wins over years with one tool or
 * of managing people, since "3+ years with React" or "3 years of people management" sit on top
 * of a longer bar. Lines of nice-to-haves are only used when nothing else says.
 */
export function experienceYears(md: string | null): number | null {
  if (!md) return null;
  const general: number[] = [];
  const specific: number[] = [];
  const managing: number[] = [];
  const preferred: number[] = [];
  // Under a "Preferred qualifications" heading, every line is a nice-to-have until the next heading.
  let inPreferred = false;
  for (const line of md.replace(/\*\*/g, "").split("\n")) {
    const heading = line.startsWith("#") || (line.length < 80 && !line.startsWith("- ") && !EXPERIENCE.test(line));
    EXPERIENCE.lastIndex = 0;
    if (heading && line.trim()) inPreferred = PREFERRED.test(line);
    for (const m of line.matchAll(EXPERIENCE)) {
      const n = /^\d/.test(m[1]) ? Number(m[1]) : WORDS.indexOf(m[1].toLowerCase()) + 1;
      // "15 years of experience" usually describes the company, not the role.
      if (n > 15) continue;
      const before = m[0].replace(/^.*?(?:years?|yrs?)\b['’]?/i, "").replace(/\s*(?:experience|exposure)$/i, "");
      // "… experience in Java" / "… experience as a software engineer": the words after count too.
      const after = line.slice((m.index ?? 0) + m[0].length).match(/^\s+(?:in|with|using|on|across|building|developing|as|of)\s+([^.,;:()]{0,60})/i)?.[1] ?? "";
      const qualifier = `${before} ${after.split(/\s+/).slice(0, 4).join(" ")}`;
      if (inPreferred || PREFERRED.test(line)) preferred.push(n);
      else if (MANAGING.test(qualifier)) managing.push(n);
      else if (GENERAL.test(qualifier.trim())) general.push(n);
      else specific.push(n);
    }
  }
  // Postings state the main bar first; later figures are often alternatives ("or 8 years with a diploma").
  if (general.length) return general[0];
  // Years with one tool are a floor for the whole role, so the largest of them is the bar.
  if (specific.length) return Math.max(...specific);
  if (managing.length) return Math.max(...managing);
  return preferred.length ? Math.min(...preferred) : null;
}

/** Markdown (as produced above) to simple HTML, for JobPosting structured data. */
export function markdownToHtml(md: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const fmt = (s: string) =>
    esc(s.replace(/\\([#>+\-*\d])/g, "$1"))
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
  return md
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n");
      if (lines.every((l) => l.startsWith("- "))) return `<ul>${lines.map((l) => `<li>${fmt(l.slice(2))}</li>`).join("")}</ul>`;
      if (block.startsWith("### ")) return `<h3>${fmt(block.slice(4))}</h3>`;
      return `<p>${lines.map(fmt).join("<br>")}</p>`;
    })
    .join("");
}
