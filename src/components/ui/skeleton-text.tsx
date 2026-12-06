/**
 * Placeholder lines that take exactly the height real text would: render it with the
 * same element and text classes (font size + line height) as the content it stands in
 * for, e.g. <SkeletonText as="h1" className="text-3xl font-semibold" width="40%" />.
 *
 * Heading levels render as a <div>: the fallback is in the streamed HTML that crawlers read,
 * and a placeholder <h1> next to the real one gives the page two H1s. Size comes from
 * className (preflight resets heading styles), so the box is identical.
 */
export function SkeletonText({
  as = "p",
  lines = 1,
  width = "100%",
  lastWidth,
  className,
}: {
  as?: "p" | "h1" | "h2" | "h3" | "div" | "span";
  lines?: number;
  /** Width of every line (CSS length). */
  width?: string;
  /** Width of the last line when there are several, to look like a paragraph. */
  lastWidth?: string;
  className?: string;
}) {
  const Tag = as === "h1" || as === "h2" || as === "h3" ? "div" : as;
  return (
    <Tag aria-hidden className={className}>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="block">
          <span
            className="inline-block h-[0.72em] animate-pulse rounded-[0.2em] bg-muted align-middle"
            style={{ width: lines > 1 && i === lines - 1 ? (lastWidth ?? "60%") : width }}
          />
        </span>
      ))}
    </Tag>
  );
}
