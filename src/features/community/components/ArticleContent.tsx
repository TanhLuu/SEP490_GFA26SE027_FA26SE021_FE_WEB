import { useEffect, useState, type ReactNode } from 'react';
import { articleFileApi } from '../api/articleFileApi';
import type { ArticleFileLocation } from '../model/articleMedia';

export function ArticleImage({
  file,
  alt,
  className = 'my-3 max-h-96 max-w-full rounded-md object-contain',
}: {
  file: ArticleFileLocation;
  alt: string;
  className?: string;
}) {
  const { path, authenticated } = file;
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    async function load() {
      await Promise.resolve();
      if (controller.signal.aborted) return;
      try {
        const image = await articleFileApi.download({ path, authenticated }, controller.signal);
        if (controller.signal.aborted) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.blob.type))
          throw new Error('image');
        objectUrl = URL.createObjectURL(image.blob);
        setUrl(objectUrl);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, authenticated]);
  return failed ? (
    <span className="text-caption text-fg-secondary">Không tải được ảnh: {alt}</span>
  ) : url ? (
    <img src={url} alt={alt} className={className} />
  ) : (
    <span className="text-caption text-fg-secondary">Đang tải ảnh…</span>
  );
}

export function ArticleContent({
  body,
  format,
  image,
}: {
  body: string;
  format?: string;
  image?: (id: string, alt: string) => ReactNode;
}) {
  if (format !== 'MARKDOWN')
    return <div className="whitespace-pre-wrap break-words text-body-lg">{body}</div>;
  const inline = (text: string): ReactNode[] => {
    const parts: ReactNode[] = [];
    let cursor = 0;
    const pattern =
      /!\[([^\]\n]*)\]\(file:([a-fA-F0-9-]{36})\)|(?<!!)\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;
    for (const match of text.matchAll(pattern)) {
      parts.push(text.slice(cursor, match.index));
      const key = match.index;
      if (match[2])
        parts.push(<span key={key}>{image?.(match[2], match[1] ?? '') ?? match[1]}</span>);
      else if (match[4]) {
        let safe = false;
        try {
          const u = new URL(match[4]);
          safe = u.protocol === 'https:' && !u.username && !u.password;
        } catch {
          /* Render invalid links as text. */
        }
        parts.push(
          safe ? (
            <a
              key={key}
              href={match[4]}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              {match[3]}
            </a>
          ) : (
            match[3]
          ),
        );
      } else if (match[5]) parts.push(<strong key={key}>{match[5]}</strong>);
      else parts.push(<em key={key}>{match[6]}</em>);
      cursor = match.index + match[0].length;
    }
    parts.push(text.slice(cursor));
    return parts;
  };
  const rows = body.split('\n');
  const blocks: ReactNode[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] ?? '';
    if (row.includes('|') && /^\s*\|?\s*:?-{3,}/.test(rows[i + 1] ?? '')) {
      const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
      const head = cells(row);
      const table: string[][] = [];
      i += 2;
      while (i < rows.length && rows[i]?.includes('|')) {
        table.push(cells(rows[i] ?? ''));
        i++;
      }
      i--;
      blocks.push(
        <div key={i} className="my-3 overflow-x-auto">
          <table className="w-full border-collapse text-body">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} className="border border-border p-3 text-left">
                    {inline(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((r, j) => (
                <tr key={j}>
                  {r.map((c, k) => (
                    <td key={k} className="border border-border p-3">
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^#{1,3} /.test(row)) {
      blocks.push(
        <h3 key={i} className="mb-2 mt-4 text-title font-semibold">
          {inline(row.replace(/^#{1,3} /, ''))}
        </h3>,
      );
    } else if (/^[-*] /.test(row))
      blocks.push(
        <ul key={i} className="ml-6 list-disc">
          <li>{inline(row.slice(2))}</li>
        </ul>,
      );
    else if (/^\d+\. /.test(row))
      blocks.push(
        <ol key={i} start={Number(row.split('.')[0])} className="ml-6 list-decimal">
          <li>{inline(row.replace(/^\d+\. /, ''))}</li>
        </ol>,
      );
    else
      blocks.push(
        <p key={i} className="min-h-4 whitespace-pre-wrap">
          {inline(row)}
        </p>,
      );
  }
  return <div className="break-words text-body-lg">{blocks}</div>;
}
