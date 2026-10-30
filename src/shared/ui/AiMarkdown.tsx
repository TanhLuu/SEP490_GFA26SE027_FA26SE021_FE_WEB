import Markdown, { type Components } from 'react-markdown';
import { memo } from 'react';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';

/** AI links are explicit external navigation only; no credentials, relative paths or other schemes. */
function aiLinkUrl(value: string): string | undefined {
  if ([...value].some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127))
    return undefined;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) &&
      url.hostname &&
      !url.username &&
      !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

const components: Components = {
  a: ({ href, children }) => {
    const safe = href ? aiLinkUrl(href) : undefined;
    return safe ? (
      <a
        href={safe}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline underline-offset-2"
      >
        {children}
      </a>
    ) : (
      <span>{children}</span>
    );
  },
  // Never fetch model-supplied images: even a valid external URL can be a tracking pixel.
  img: ({ alt }) => <span className="text-fg-muted">{alt ?? ''}</span>,
  h1: ({ children }) => <h3 className="mb-2 mt-4 font-semibold">{children}</h3>,
  h2: ({ children }) => <h4 className="mb-2 mt-4 font-semibold">{children}</h4>,
  h3: ({ children }) => <h5 className="mb-2 mt-3 font-semibold">{children}</h5>,
  h4: ({ children }) => <h6 className="mb-2 mt-3 font-semibold">{children}</h6>,
  h5: ({ children }) => <h6 className="mb-2 mt-3 font-semibold">{children}</h6>,
  h6: ({ children }) => <h6 className="mb-2 mt-3 font-semibold">{children}</h6>,
  pre: ({ children }) => (
    <pre className="my-3 max-w-full overflow-x-auto rounded-lg bg-page p-3 text-caption leading-relaxed">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="my-3 max-w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-body">{children}</table>
    </div>
  ),
};

/** Render approved AI text; raw HTML is ignored, code stays literal and no untrusted HTML is inserted. */
export const AiMarkdown = memo(function AiMarkdown({
  children,
  className = '',
}: {
  children: string;
  className?: string;
}) {
  return (
    <div
      className={`min-w-0 text-body leading-relaxed [overflow-wrap:anywhere] [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_em]:italic [&_del]:line-through [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_li>p]:my-1 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-fg-secondary [&_code]:font-mono [&_code]:text-caption [&_pre]:whitespace-pre [&_th]:border [&_th]:border-border [&_th]:bg-page [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_hr]:my-3 [&_hr]:border-border ${className}`}
    >
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        skipHtml
        urlTransform={(value, key) => (key === 'href' ? aiLinkUrl(value) : undefined)}
        components={components}
      >
        {children}
      </Markdown>
    </div>
  );
});
