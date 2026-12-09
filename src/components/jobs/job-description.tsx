import ReactMarkdown, { type Components } from "react-markdown";

// Descriptions come from company job boards. react-markdown never renders raw HTML, and images are
// dropped, so a posting can only ever show text, lists and links.
const components: Components = {
  a({ href = "", children }) {
    return /^https?:\/\//.test(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc">
        {children}
      </a>
    ) : (
      <>{children}</>
    );
  },
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
};

export function JobDescription({ markdown }: { markdown: string }) {
  return (
    <div className="prose prose-neutral max-w-none dark:prose-invert prose-headings:text-base prose-headings:font-semibold prose-h3:mt-8 prose-h3:mb-2 prose-p:leading-7 prose-li:my-1 prose-a:text-brand">
      <ReactMarkdown components={components} disallowedElements={["img"]} unwrapDisallowed>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
