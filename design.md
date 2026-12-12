---
name: design-guidelines
description: "Design, build, or substantially improve any Builder One Stop surface: app screens (jobs, contribute, practice, launchpad, review, studio), interactive explainers (DSA visualizer, how it works), articles, the marketing home page, and fixed graphics such as Open Graph cards. Use whenever a page needs careful judgment, Geist typography, a neutral palette, honest evidence, fast loading, and the right scale and density for where it will be seen."
metadata:
  version: "3.0.0-builder"
---

# Builder One Stop design guidelines

Act as an excellent designer, editor, information architect, data storyteller, and design engineer. Turn the available material into a finished surface: an app screen, an interactive explainer, an article, the marketing home page, or a fixed-size graphic. Shape the argument and the page together; do not merely restyle a data dump or assemble generic components.

Builder One Stop is a free platform for engineers, mostly students and early-career developers in India: watch algorithms run, practise DSA sheets, read engineering write-ups, find good first issues and paid open source programs, browse tech jobs in India and remote, and launch what you build. Its readers are often on a phone, often on a slow connection, and often comparing it with a dozen other prep sites. They trust what is exact, current, and fast.

## Principles

Make every surface precise, calm, direct, technically literate, evidence-led, and restrained. Build confidence through clarity, proof, and command of the material. Never manufacture confidence through hype, decoration, novelty, false certainty, or exaggerated claims.

Start with the reader's job, not the page category. Identify who will see this and where, what they need to understand, decide, or do, the strongest supported answer, the evidence that earns that answer, and the caveat that could change it.

Every surface shares one visual language: Geist typography, a neutral palette, one shared grid, the real product and real evidence as imagery, and restraint. What changes between an app screen, an explainer, an article, the home page, and an Open Graph card is scale, density, and pacing, never the language. None of them should resemble a generic SaaS template, an ed-tech course site, or a stock slide theme.

Speed is part of the design. A page that is beautiful but slow on a mid-range Android phone over 4G has failed its reader. See [Performance](#performance).

## Choose the surface and its canvas

Decide what you are making before designing. The canvas sets scale, density, and chrome, and it decides which canvas section below applies.

| Surface | Routes | How it is seen | What leads | Canvas section |
| --- | --- | --- | --- | --- |
| App screen | `/jobs`, `/contribute`, `/practice`, `/launchpad`, `/review`, `/me`, `/bookmarks`, `/settings`, `/studio` | Used repeatedly, often on a phone, to find or track something | The data the task needs, and the next action | Product interfaces |
| Interactive explainer | `/learn/dsa/**`, `/learn/how-it-works/**` | Used alone to watch a process run and test it | The working visualizer | Interactive explainers |
| Article or detail page | `/learn/[slug]`, `/jobs/[slug]`, `/p/[slug]`, `/u/[key]`, `/ready/[id]` | Read alone, to learn or decide | The answer and its decisive evidence | Documents |
| Marketing page | `/`, `/launch` | A visitor arrives cold and decides in seconds whether to stay | What the product does, the primary action, and proof | Marketing pages |
| Fixed graphic | `opengraph-image.tsx` routes | Glimpsed small in a feed or chat preview | One statement | Fixed graphics |
| Slide deck | Rare; only when asked | A room follows a speaker | One point per slide | Slide decks |

Apply the shared system to every surface, then apply only the matching canvas section. Where a canvas section conflicts with a shared rule, the canvas section wins. A mixed surface takes its canvas from its container and borrows evidence rules for the part inside it: the home page that previews jobs is a marketing page, and the job rows inside it still follow the list rules.

Never carry one canvas's habits onto another. An explainer is not an article with a widget bolted on, the home page is not a memo, an article is not a campaign, and an app screen is not a landing page. Do not use this file for email.

## Use this priority order

When requirements compete, protect them in this order:

1. Preserve supplied facts, formulas, units, qualifiers, privacy requirements, and task constraints.
2. Preserve the project's framework, routes, caching model, and established design foundation.
3. Make the reader's question, strongest supported answer, and material evidence immediately clear.
4. Keep the page fast: no new blocking work, no new client JavaScript without a reason (see [Performance](#performance)).
5. Keep one recognizable visual language: Geist typography, the shared grid, and restraint.
6. Fit the canvas: scale, density, and chrome follow where and how the surface is seen.
7. Choose a composition specific to this material; avoid both generic model defaults and a fixed template.
8. Refine responsive behavior, interaction, and details without weakening the hierarchy.

Ask one grouped set of questions only when proceeding could change meaning, privacy, formulas, units, populations, periods, recommendations, deadlines, owners, or calls to action. Otherwise omit the unknown, label it honestly, and proceed. Never mention upcoming or unreleased features anywhere on the public site.

## Integrate with the project

Builder One Stop is Next.js 16 (App Router, Cache Components with partial prerendering), React 19, Tailwind CSS 4, shadcn/ui on Base UI (`base-nova`), Drizzle on Neon Postgres, and Clerk for auth, deployed on Vercel. This Next.js version differs from older ones: read the relevant guide in `node_modules/next/dist/docs/` before writing framework code.

Edit the files that naturally own the experience. Do not force a single-file deliverable, raw HTML, or a new framework.

Foundation values live once, as CSS custom properties in `src/app/globals.css`, exposed to Tailwind through `@theme`. Components use those tokens, never raw palette values such as `bg-white`, `text-gray-500`, or hex codes. Do not create a parallel token system. Geist and Geist Mono load once in `src/app/layout.tsx` through `next/font/google`; no other rule may override them.

Keep pages server components. A client component is for state the reader changes (a toggle, a form, a visualizer) and must sit as low in the tree as possible.

Do not add third-party JavaScript, chart libraries, icon kits, stock assets, analytics, or other dependencies without authorization. `lucide-react` is the only icon set.

shadcn/ui components (button, input, dropdown menu, skeleton, and so on) live in `src/components/ui`. Their variables are aliases of the foundation values, never a second palette, and they follow every rule in this file: no badges for ordinary metadata, no card around every section, and icons only where they make a control faster to recognize.

## Work in four passes

### 1. Frame the reader's job

Inspect all available material before designing. Privately establish:

- Who sees this, to decide, understand, or do what?
- Where do they see it: on a phone between classes, at a desk, in a chat preview, or in a tool they use every day? The setting sets scale, density, and how much one view can carry.
- What is the strongest supported answer?
- What evidence makes that answer credible?
- What tradeoff, uncertainty, or limit changes its interpretation?
- What should remain available for audit without dominating the first read?

Normalize facts, units, dates, sources, formulas, contradictions, unknowns, and privacy constraints. Distinguish observation, derivation, projection, recommendation, and causation. Never invent intent, ownership, urgency, certainty, deadlines, approvals, future behavior, salaries, or company claims.

Order by reader need, not source order. A page supports two reading speeds:

- **Quick path:** identity, title, headings, decisive values, captions, and conclusion communicate the point quickly.
- **Detail path:** exact tables, assumptions, methodology, caveats, and sources preserve the record.

Write the quick path in plain language a second-year student can understand and repeat. Keep exact technical terms, units, and source vocabulary in the detail path. Define an unfamiliar term in plain words at first use, then use the exact term consistently. Never let this file's own vocabulary, such as composition, hierarchy, focal relationship, or mediation, leak into page copy.

Simplify language, never the claim. Preserve every qualifier, population, period, unit, condition, comparison basis, and uncertainty that changes meaning. Prefer a concrete supported statement over evaluative shorthand such as "tiny," "huge," "easy," or "fast."

Keep exhaustive lists after the decision path or behind native disclosure. A filterable list with dozens of rows should default to a neutral, decision-relevant subset and say so; keep an explicit way to see all rows and show the current and total counts.

Every section must answer a new reader question. Combine duplicates. Remove ceremony. Keep one home for each claim.

### 2. Choose the composition

The opening is the argument, not a masthead followed by setup. If the reader saw only the first viewport, they should remember the central relationship, decision, or tool, not merely the title or mood.

Before designing, privately name the obvious layout the category would suggest. Reject it unless the material earns it. When the material admits multiple structures, privately compare two materially different hypotheses (topology, density, evidence placement) before coding, and pick the one that makes the reader's job clearest.

Match the opening to the job:

- **An app screen:** the data the task needs and the next action are visible without scrolling; navigation stays quiet.
- **An explainer:** the visualizer and its controls are the first thing on the page; explanation follows.
- **A comparison:** alternatives sit on the same visual basis so the difference is seen, not reconstructed from prose.
- **A trend or benchmark:** the relationship or exception leads; exact records sit below.
- **The marketing home page:** what the product does, the primary action, and one piece of proof share the first viewport.
- **A fixed graphic:** one statement that reads as complete at thumbnail size.

Choose geometry before components. Map the material to a visual variable:

- Magnitude or rank → position or length on a common scale.
- Change over time → horizontal order and aligned position.
- Composition → proportion.
- Threshold or range → distance from a boundary.
- Process or dependency → connection and sequence.
- Qualitative alternatives → aligned rows or deliberately contrasted columns.

Use tables for precise lookup, prose for one conclusion, and charts only for relationships that become faster to understand visually.

Compose the page as a field, not a stack of components. Establish one throughline and one focal relationship in each major section. Pace the scroll deliberately: vary density and quiet while retaining one visual grammar. Repetition creates rhythm only when the repeated items are true peers. End with the resolved decision, next action, or open question; do not let the page simply stop after a list.

Give every page one organizing move that belongs to its material: a comparison geometry, a threshold, a sequence, a diagram, or the interaction itself. It must clarify the subject, not decorate it.

Use a squint test: at a glance, the dominant object should be obvious and the reading path stable. Use a text-mask test: with the words blurred, the hierarchy should still communicate identity, emphasis, grouping, and progression.

Scale expression to the job. On app screens, articles, and explainers, ambition shows as precision. On the home hero or a social card, commit to one dominant move made from type scale, proportion, and placement, and keep every other region quiet.

Create presence through commitment, not effects. When the material feels thin, improve selection, hierarchy, or comparison; leave unsupported gaps honest. Never fill an evidence gap with panels, borders, icons, color fields, decorative charts, or effects.

### 3. Build

Build with the tokens and type roles below, server-first, then refine.

### 4. Inspect and revise privately

See [Inspect and revise](#inspect-and-revise-privately).

## Visual system

The subsections below are shared by every surface. The canvas sections after them set the scale, chrome, and density for each kind of page.

### Identity

Name the product, Builder One Stop, in plain type, in the heading weight, where the eye starts, and nowhere else in the same view. Do not draw a logo, monogram, or symbol; none exists. Never borrow another company's logo, wordmark, or brand as decoration. Company names in job and repository lists are data, shown as text.

### Grid and alignment

Use one shared outer grid: 12 columns on desktop, 6 on tablet, and 4 on mobile, inside `Container` (`max-w-6xl`, 16px side padding on mobile and 24px from `sm`). Reading prose occupies 6–7 desktop columns (`Container narrow` or `max-w-prose`). Tables, visualizers, and major comparisons may use all 12. App screens may use fixed panes, such as a filter rail beside a list; align everything inside each pane to one inner edge.

Every object aligns to a shared edge, baseline, grid line, or deliberate optical center. Equivalent blocks share type roles, value positions, internal rows, and action alignment. Do not strand content in a narrow track while usable columns remain empty.

Make column gutters unmistakable. If adjacent columns can be misread as one line, widen the gutter, rebalance, or stack.

Open space must amplify the focal object. Large empty rectangles caused by an underfilled split or an orphaned third item are layout failures. Three true peers occupy one three-column row; a dominant peer may earn more width when its difference is meaningful. Do not force unequal findings into equal cells.

### Typography and rhythm

Use Geist Sans for prose, headings, labels, controls, tables, counts, dates, and percentages. Use Geist Mono only for code, commands, paths, raw tokens, complexity notation such as `O(n log n)`, and short identifiers. Set only the identifier in Mono, not its sentence.

Use the type roles in the foundation values through their Tailwind names (`text-display`, `text-title`, `text-heading`, `text-subheading`, `text-lede`, `text-base`, `text-sm`, `text-label`). Do not create arbitrary sizes such as `text-[11px]` or arbitrary weights. One page title per page, in `text-title`; `text-display` only for the single statement on the home hero. Headings use `font-heading`; body uses regular; emphasis is scarce. Use `tabular-nums` for aligned numbers. Equivalent peers share role, size, weight, line-height, and numeric treatment.

Build vertical rhythm from relationships. Distance is the first signal of structure:

- **One scale.** Every vertical distance is a step on the spacing scale.
- **Few levels, clearly apart.** Choose one distance per relationship (inside a unit; between items; between groups; between sections) and hold it. Each level is at least 1.5 times the one below it.
- **A heading belongs to what follows.** The space above a heading is at least twice the space below it.
- **Annotations bind to their object.** A caption, source, legend, or helper sits closer to what it qualifies than to anything else.
- **Same relationship, same distance.** Every section break is identical.
- **Leading tightens as type grows.** About 1.5 for body, 1.2–1.3 for headings, 1–1.1 for display.
- **Columns share a top.**
- **Containers hold their content.** Padding inside a bordered region is at least the largest gap inside it.

Give every gap one owner: a flow, stack, or grid sets it; children do not add competing margins. Within-group gaps are 4–16px, between-group gaps 24–32px, section turns 32–48px, and 64px only for a true chapter break.

Keep body text at a comfortable size; never use tiny gray copy to make density fit. Keep prose near 60–68 characters per line. Separate paragraphs with space.

Write sentence-case headings that state the specific claim or the reader's question. Avoid all-caps eyebrows, overlines, tracked mono labels, decorative section numbers, synthetic symmetry, and generic praise. A useful title says what happened, what changes, or what to do; it does not name the genre.

Write like a trusted senior engineer: clear, competent, and direct. Use numerals, comma separators from four digits (Indian grouping such as 1,00,000 only where the source uses it), the Oxford comma, curly quotes in prose, and exact capitalization such as Next.js, PostgreSQL, LeetCode, and GitHub. Name every action with a verb and its object. Do not write seamless, effortless, powerful, robust, blazing, supercharge, unleash, revolutionize, game-changing, cutting-edge, next-generation, world-class, best-in-class, or "crack the interview." No rhetorical questions, exclamation marks, "It's not X, it's Y," or "No X. No Y. Just Z." Avoid em dashes.

Hang the opening quotation mark of a pull quote or testimonial outside the text edge with a negative `margin-inline-start` near 0.4em.

### Color, surfaces, and boundaries

Design in monochrome. There is no brand accent color. Use color only when it adds meaning to state, action, or data, and pair it with a non-color cue. Do not turn a link, a recommendation, or a highlight orange or green merely because it is important. Links in prose are underlined; interactive rows show hover with the selected surface.

Light and dark themes follow the operating system (`prefers-color-scheme`); there is no visible switcher. Both must hold equal hierarchy and contrast. Use only tokens so both themes work; never write `bg-white` or `text-black`.

The page is one continuous canvas. Earn a surface or border only when it communicates selection, interaction, warning, or a grouping that spacing cannot express. Prefer spacing, alignment, typography, and density before borders or boxes. Do not wrap every section, metric, or list item in a card. Avoid nested panels. Radii are 6px for controls and 8px for surfaces.

Hard reject decorative gradients, gradient text, glows, blobs, dot or grid backgrounds, stripes, textures, glass effects, colored side rails, ornamental shadows, alternating tinted section bands, and fake depth. A gradient is acceptable only as a labelled continuous data scale.

### Data and evidence

Make the visual encoding honest. Show units, periods, populations, and bases near the evidence they qualify. Use zero baselines for length encodings. Every peer bar shares one scale and its length encodes the value. Size repeated horizontal bars as one layout, with shared label, plot, and value lanes.

Chart marks are square: bars, columns, tracks, segments, cells, and legend swatches have no corner radius (`rounded-none`, no `rx`). Radius belongs to controls and surfaces, never to data. Point marks may be circles.

Anchor every annotation to the mark it describes. Mark an event on a time axis with a thin dashed vertical line through the plot; mark a threshold with a thin dashed horizontal line labelled at one end, both 1px in the secondary text color.

Prefer direct labels to legends. Use a caption to state what to notice and what the chart does not establish. Provide a text alternative for material chart data.

Tables are evidence:

- Use a semantic `<table>` with caption, head, and body.
- Span the full evidence width.
- Match each column header's alignment to its cells: text left, numbers right, both with `text-right tabular-nums` on the `<th>` and every `<td>`.
- Body cells use `vertical-align: baseline`.
- Give the row-label column room to stay on one line.
- Do not repeat a category in a column for a run of rows; group instead.
- Never clip, truncate, or shrink a header to preserve a neighboring rail.

Diagrams follow the same discipline: nodes on shared grid lines, orthogonal connectors that never cross a node or label, one arrowhead shape (a solid triangle about 3 × 4 times the stroke), labels beside connectors, plain rectangular nodes.

### Interaction

Treat interaction as evidence. A visualizer or form makes one model legible and lets the reader test what matters.

Define one canonical state model: inputs, defaults, ranges, increments, and derived outputs. One control owns each variable. Pre-render the default state on the server where possible. Update dependent outputs atomically.

Use native controls with visible labels, clear units, visible focus (`focus-visible:ring-3 ring-ring/50`), and one concise live status. Keep a field's label and helper outside its bordered input. Preserve invalid entries rather than silently clamping. Every control works by keyboard and screen reader.

Optimistic updates (upvote, bookmark, save, progress ticks) confirm instantly and roll back with a plain message on failure.

### Motion and delight

Default to stillness. Motion exists in explainers because it is the subject: a step animation explains a state change. Elsewhere, add motion only to preserve continuity or confirm an action, under 200ms. Never reveal sections on scroll, auto-scroll, animate decoration, or pulse status dots. Respect `prefers-reduced-motion`: visualizers start paused and jump between steps.

Create delight through unusually clear evidence or unusually low friction: an algorithm understood in one run, a job list that answers "can I apply?" at a glance. Do not manufacture personality with jokes, confetti, or Easter eggs.

### Media and icons

Use real product views only: the actual visualizer, the actual code, a diagram of the mechanism drawn as crisp vector shapes. Never add stock imagery, AI illustrations, abstract shapes, fake screenshots, or invented terminal output. Do not use icons as decoration or put them in tiles. Use a lucide icon only where it makes a control faster to recognize (search, external link ↗, upvote, bookmark, close, menu, play, pause, step).

## Apply the canvas

### Product interfaces: app screens

An app screen is a tool, used repeatedly by someone who already knows why they are there. It makes the data scannable and the next action obvious, and stays out of the way otherwise.

- **Chrome.** One slim 56px header across the site: the product name in plain type on the left, the primary navigation beside it (Learn, Jobs, Contribute, Launchpad), and account actions on the right. The current section is marked by foreground color plus an underline. On phones the navigation moves to its own row beneath. No marketing copy or hero on app screens; the site footer is quiet.
- **Page head.** Title (`text-title`), one sentence of orientation in secondary text, and live counts if sourced. No eyebrow above the title.
- **Layout.** A filter rail beside a list on desktop; on narrow screens filters collapse above the list. Lists are rows divided by hairlines, not a grid of cards.
- **Density.** Use `text-sm` (14/20) for most row text and `text-label` (13/18) for metadata. Every row has the same structure so one column of values scans down the list.
- **Selection and hover.** Use the selected surface (`bg-muted`) and stronger text, not a colored rail.
- **State color.** Red for errors, amber for warnings, green only for a sourced success state (solved, applied, merged), each with a text label. Ordinary metadata (location, language, stars, dates) is plain text, never a pill. A label from the source, such as a GitHub issue label, may be a quiet outlined tag.
- **States.** Every list has written loading, empty, and error states that say what is missing and how to get it. Loading skeletons match the final layout exactly so nothing shifts.

### Interactive explainers

DSA visualizer and how-it-works pages exist to let the reader watch a process run.

- The visualizer, its play/step controls, and the synced pseudocode are the first viewport on desktop. Explanation, complexity, and practice links follow below.
- Visualizer state colors carry meaning (comparing, swapping, sorted, visited, path, wall) and always have a legend with text or a per-step caption that says the same in words. Use the visualizer palette in the foundation values; never invent new hues per page.
- Cells and bars are square (`rounded-none`).
- A race mode puts both runs on the same scale and step clock so the difference is seen.
- Controls are native buttons and ranges with labels; the current step is announced in one polite live region.

### Documents: articles and detail pages

A document is read alone and may be audited. Prose keeps near 60–68 characters; code blocks, tables, and diagrams may use the full width. No hero, no persuasion beyond the evidence, no invented call to action. Metadata (topic, author, reading time, date) sits in one quiet line under the title in `text-label`. A table of contents may sit in a right rail on wide screens.

### Marketing pages

A visitor arrives cold and decides within seconds whether this is for them.

- **Opening.** The first viewport at 1440 × 900 and 390 × 844 holds the headline, one supporting paragraph, the primary action, and proof. The headline says what the product does in about eight words or fewer. Proof is real: live counts from the database, or the real visualizer.
- **Hero shape.** On desktop, the headline in columns 1–7, the paragraph, actions, and proof in columns 8–12. Never leave half the first viewport empty beside a left-aligned column.
- **Actions.** One primary and at most one secondary action per view, as pill buttons (40px in the hero, 36px elsewhere), sentence case, naming the action. Show them once, in the hero; do not repeat them at the bottom of the page.
- **Scale.** Hero headline 64px desktop and 40px mobile, line-height 1, `-0.06em`. Section headings 40–48px desktop, 32px mobile. Hero paragraph 18–20px secondary text. A lone proof number may be 48–64px.
- **Layout.** Section padding 96px desktop, 64px mobile. Separate sections with space or one hairline, not alternating bands. Present peer capabilities as a ruled grid (hairline dividers, no card per cell) and give the most important capability more width.
- **Proof.** Each number with its unit and basis on the adjacent line. State each proof point once.
- **Still rejected:** all-caps eyebrows, gradients, glows, dot grids, "New" badges, icon tiles, and a card around every feature.

### Fixed graphics: Open Graph and share cards

A graphic is glimpsed small, in a feed or a WhatsApp preview, beside competing content. It carries one statement and the product name.

- One message: a headline, or one number with its label. Use only supplied facts.
- Canvas 1200 × 630, margin about 64px.
- Headline 64–96px, the largest size that fits in three lines, line-height about 1, `-0.06em`, heading weight up to 600 for thumbnail legibility. Secondary line 28–40px. Nothing below 24px.
- The product name sits top-left on the margin in the heading weight, smaller than the message.
- One solid neutral background (white, #FAFAFA, #171717, or black). A visualizer picture is allowed when it is the real subject, drawn with the visualizer palette and square marks.
- Cards made together share background, margins, name position, and type roles.

### Slide decks

Only when asked. 16:9 at 1920 × 1080, 96px margins, one point per slide stated as a sentence headline (64–72px), body text 32–40px, nothing below 20px, evidence filling at least two thirds of the body, black background unless the room is bright.

## Performance

Readers are on phones and variable networks. Treat these as design constraints, checked before handoff:

- **Server first.** Pages are server components. Static parts prerender into the shell; data that varies per request streams in behind `Suspense` from cached queries (`"use cache"` with tags). Never block the shell on the database or on `auth()`.
- **Client JavaScript budget.** Every route already pays for React, Next.js, and Clerk. A new client component must hold interactive state; static markup stays on the server. Heavy libraries (Mermaid, editors, visualizer engines for secondary views) load with `import()` or `next/dynamic` only where used. Do not import a client library into a shared component.
- **No layout shift.** Skeletons reproduce the final layout's lines, heights, and widths. Reserve space for auth controls, avatars, counts, and media. CLS target: 0.
- **Fonts.** Only Geist and Geist Mono, latin subset, via `next/font`. No other web fonts.
- **Images.** `next/image` with explicit size for every raster; avatars from the allowed hosts only.
- **Links.** Use `next/link` so routes prefetch; keep `prefetch` on high-intent links in lists.
- **CSS.** Tailwind utilities only; no runtime CSS-in-JS. Do not add global CSS that ships on every page for one page's needs.
- **Targets** (Lighthouse mobile, production build): performance ≥ 95, accessibility 100, LCP ≤ 2.5s, TBT ≤ 150ms, CLS 0.

## Inspect and revise privately

Render the actual result at the size it ships: pages at 1440px and 390px wide in both light and dark themes, explainers while running, and Open Graph cards at 1200 × 630 and again at one third scale. Run a production build and Lighthouse mobile on changed routes.

Review in this order:

1. **First read.** Is it immediately clear what this is and what to do?
2. **Canvas fit.** Does an app screen show the task's data and next action without scrolling? Does an explainer lead with the working tool? Does the home page show headline, action, and proof in the first viewport? Did one canvas's chrome leak into another?
3. **Language.** Can a second-year student repeat the point after reading the headings? Is every unfamiliar term defined? Did simplification keep every qualifier?
4. **Composition.** One dominant object per section? Any accidental empty space?
5. **Typography.** Roles consistent, peers equal, baselines aligned, prose readable, every gap owned, every heading closer to its content than to the block above?
6. **Evidence.** Does geometry prove the claim? Marks square? Tables full width with matching header alignment? Labels clear?
7. **Restraint.** Can any surface, border, pill, icon, color, or section be removed without losing meaning? Remove it.
8. **Themes and reflow.** Light and dark equivalent? No overflow at 390px; tables and code scroll inside their own box?
9. **Speed.** No new client bundle without need, no shift while streaming, targets met?
10. **Trust and access.** Landmarks, one `h1`, ordered headings, skip link, labels, focus, text alternatives, sources, caveats.

Fix the highest-impact defect, render again, and repeat until no known material issue remains. Deliver the implementation, not a score or a process diary.

## Reject generated-design reflexes

Do not ship any of these:

- All-caps or tracked eyebrows, kickers, overlines, mono labels, and decorative numbered section labels.
- Em dashes.
- Decorative gradients, glows, blobs, dot grids, stripes, textures, glass, or ornamental shadows.
- A brand accent color used for emphasis, hover, or links.
- Generic centered hero copy followed by a card grid.
- Repeated metric boxes when one composed relationship would be clearer.
- A badge, pill, or rounded capsule for ordinary metadata.
- Cards nested inside cards, or borders used to repair weak hierarchy.
- Alternating tinted section bands.
- Icon tiles, oversized icons, or mixed icon styles.
- An invented logo, monogram, or symbol.
- Tiny muted prose, arbitrary font sizes, inconsistent peers, or misaligned baselines.
- A narrow table floating in a wide section, or a wide table squeezed into broken words.
- Decorative charts, legends that replace direct labels, or color without meaning.
- Rounded bars, columns, cells, tracks, or legend swatches.
- Identical section silhouettes across unrelated reader questions.
- Repeated summary, rationale, and conclusion sections that say the same thing.
- Authoring-process narration on the page.
- Visible theme controls, stock imagery, fake screenshots.
- Invented commands, interface states, dates, salaries, labels, or metrics.
- Hype words, rhetorical questions, and rebuttal cadence.
- A marketing page that reads as a memo, or an article that reads as a campaign.
- A client component for static content, or a skeleton that does not match its final layout.

When you catch one, rewrite the element so it is no longer needed; do not shrink, mute, or restyle it. Restraint is precise hierarchy, excellent typography, clear evidence, strong alignment, and deliberate tension; it is not merely black, white, thin rules, and empty margins.

## Foundation values

The single source for colors, type, spacing, and shape. They are defined once in `src/app/globals.css` and used through the Tailwind names listed.

**Type families.** Geist Sans (`font-sans`) for everything except code and identifiers; Geist Mono (`font-mono`) for those.

**Weights.** Regular 400 body; 450 headings (`font-heading`); 500 labels and emphasis (`font-medium`); 600 sparingly (`font-semibold`).

**Type roles** (size/line-height, tracking):

| Tailwind name | Size / line-height | Tracking | Use |
| --- | --- | --- | --- |
| `text-display` | 64/64 | −0.06em | Home hero only (40/40 on mobile via `text-hero-sm`) |
| `text-title` | 40/48 | −0.06em | Page title (`text-title-sm` 32/40, −0.04em, on mobile) |
| `text-heading` | 24/32 | −0.04em | Section headings |
| `text-subheading` | 20/26 | −0.02em | Nested headings |
| `text-base` + `font-heading` | 16/24 | −0.02em | Minor headings, row titles |
| `text-lede` | 18/28 | normal | One orientation passage |
| `text-base` | 16/24 | normal | Body |
| `text-sm` | 14/20 | normal | Compact interface text |
| `text-label` | 13/18 | normal | Labels and metadata |

Marketing section headings use 48/56 (`text-section`) on desktop. Above 96px and for large numerals, use −0.02em to −0.04em.

**Light theme.** Background `#FFFFFF` (`bg-background`), secondary background `#FAFAFA` (`bg-secondary`), selected background `#F0F0F0` (`bg-muted`, `bg-accent`), primary text `#171717` (`text-foreground`), secondary text `#4D4D4D` (`text-muted-foreground`), hairline `#EAEAEA` (`border-border`), control border `#D4D4D4` (`border-input`).

**Dark theme.** Background `#000000`, secondary background `#0A0A0A`, selected background `#1C1C1C`, primary text `#EDEDED`, secondary text `#A1A1A1`, hairline `#2E2E2E`, control border `#3D3D3D`.

**Contrast surface.** `#171717` with text `#EDEDED` and secondary text `#A4A4A4` (`bg-contrast`, `text-contrast-foreground`).

**State colors** (text-safe at WCAG AA; `text-error`, `text-warning`, `text-success`, each with a subtle `bg-*-subtle`). Light: error `#C4252B`, warning `#9A5000`, success `#227034`. Dark: error `#FF6B70`, warning `#F5A524`, success `#5FC472`.

**Visualizer palette** (explainers and their share cards only, always with a text cue): current step orange (`viz-current`, #C2410C light and #F97316 dark), compare amber, swap or write blue, done or path green, visited light blue, error red, wall the primary text color. Use Tailwind's amber, sky, emerald, and red at the strengths already used in `src/components/dsa/views.tsx`; do not add new hues.

**Spacing.** 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, then 96 and 120 for section margins.

**Shape.** Radius 6px controls (`rounded-md`), 8px surfaces (`rounded-lg`); larger radius names resolve to 8px. `rounded-full` only for avatars and marketing pill actions. Hairlines are 1px.

## Accessibility and responsive behavior

Use landmarks, one descriptive `h1`, ordered headings, a skip link, native controls, semantic tables, figures and captions, accessible names, visible focus, and text alternatives. Meet WCAG AA and never rely on color alone. Source order is reading order.

Do not conceal page overflow. Give grid and flex children `min-w-0`; reflow before shrinking. On a narrow screen a table, code block, or command scrolls inside its own container with its content intact. Touch targets are at least 40px tall on phones.

The target is judgment, not decoration.
