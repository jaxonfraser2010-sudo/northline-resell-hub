import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Raw HTML in the source is shown as text, never run, so edited pages stay safe. */
export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children: c }) => <h2>{c}</h2>,
        a: ({ href = "", children: c }) =>
          href.startsWith("/") ? (
            <Link href={href}>{c}</Link>
          ) : (
            <a href={href} rel="noopener noreferrer" target={href.startsWith("https:") ? "_blank" : undefined}>
              {c}
            </a>
          ),
        table: ({ children: c }) => (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table">
            <table>{c}</table>
          </div>
        ),
        img: () => null,
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
