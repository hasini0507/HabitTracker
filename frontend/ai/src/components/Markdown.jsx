import ReactMarkdown from "react-markdown";
const heading = ({ node, ...props }) => <h3 className="font-semibold text-sm md:text-base mt-3 mb-1" {...props} />;
const components = {
  p: ({ node, ...props }) => <p className="mb-2 last:mb-0 leading-relaxed" {...props} />,
  strong: ({ node, ...props }) => <strong className="font-semibold" {...props} />,
  em: ({ node, ...props }) => <em className="italic" {...props} />,
  ul: ({ node, ...props }) => <ul className="list-disc pl-4 md:pl-5 my-2 space-y-1" {...props} />,
  ol: ({ node, ...props }) => <ol className="list-decimal pl-4 md:pl-5 my-2 space-y-1" {...props} />,
  li: ({ node, ...props }) => <li className="leading-relaxed" {...props} />,
  h1: heading, h2: heading, h3: heading,
  blockquote: ({ node, ...props }) => <blockquote className="border-l-2 border-brand-500/40 pl-3 my-2 italic text-soft" {...props} />,
  pre: ({ node, ...props }) => <pre className="max-w-full overflow-x-auto rounded-lg p-3 my-2 text-xs" style={{ background: "var(--chip-bg)" }} {...props} />,
  code: ({ node, ...props }) => <code className="rounded text-[0.85em] font-mono" style={{ background: "var(--chip-bg)" }} {...props} />,
  a: ({ node, href, ...props }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-700 dark:text-brand-300 underline underline-offset-2 break-all" {...props} />,
  img: ({ node, ...props }) => <img className="max-w-full h-auto rounded-lg" loading="lazy" {...props} />,
  hr: () => <hr className="my-3 divider" />,
};
export default function Markdown({ children, className = "" }) {
  return <div className={`w-full min-w-0 max-w-full text-[13px] md:text-sm leading-relaxed [overflow-wrap:anywhere] ${className}`}><ReactMarkdown components={components}>{children || ""}</ReactMarkdown></div>;
}
