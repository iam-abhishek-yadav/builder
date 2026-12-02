/**
 * Placeholder lines that take exactly the height real text would: render it with the
 * same element and text classes (font size + line height) as the content it stands in
 * for, e.g. <SkeletonText as="h1" className="text-3xl font-semibold" width="40%" />.
 */
export function SkeletonText({
  as: Tag = "p",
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
