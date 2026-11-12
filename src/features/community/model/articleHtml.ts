import { serializeArticleTable } from './articleEditing';

/**
 * Converts between the stored article text (the line-based subset that ArticleContent renders:
 * one block per line, **bold**, *italic*, [links](https://…), ![images](file:id), `## ` headings,
 * `- ` / `1. ` list items and pipe tables) and the HTML shown in the visual editor.
 */

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const INLINE =
  /!\[([^\]\n]*)\]\(file:([a-fA-F0-9-]{36})\)|(?<!!)\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;

function inlineHtml(text: string): string {
  let html = '';
  let cursor = 0;
  for (const match of text.matchAll(INLINE)) {
    html += escape(text.slice(cursor, match.index));
    if (match[2])
      html += `<img data-file-id="${escape(match[2])}" alt="${escape(match[1] ?? '')}">`;
    else if (match[4]) html += `<a href="${escape(match[4])}">${escape(match[3] ?? '')}</a>`;
    else if (match[5]) html += `<strong>${escape(match[5])}</strong>`;
    else html += `<em>${escape(match[6] ?? '')}</em>`;
    cursor = match.index + match[0].length;
  }
  return html + escape(text.slice(cursor));
}

export function articleToHtml(body: string): string {
  const rows = body.split('\n');
  const blocks: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] ?? '';
    if (row.includes('|') && /^\s*\|?\s*:?-{3,}/.test(rows[i + 1] ?? '')) {
      const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
      const head = cells(row);
      const body: string[][] = [];
      i += 2;
      while (i < rows.length && rows[i]?.includes('|')) body.push(cells(rows[i++] ?? ''));
      i--;
      blocks.push(
        `<table><thead><tr>${head.map((c) => `<th>${inlineHtml(c.trim())}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${inlineHtml(c.trim())}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`,
      );
    } else if (/^#{1,3} /.test(row))
      blocks.push(`<h3>${inlineHtml(row.replace(/^#{1,3} /, ''))}</h3>`);
    else if (/^[-*] /.test(row) || /^\d+\. /.test(row)) {
      // Consecutive list lines become one list so the editor can continue it with Enter.
      const numbered = /^\d+\. /.test(row);
      const marker = numbered ? /^\d+\. / : /^[-*] /;
      const items: string[] = [];
      while (i < rows.length && marker.test(rows[i] ?? ''))
        items.push(`<li>${inlineHtml((rows[i++] ?? '').replace(marker, ''))}</li>`);
      i--;
      blocks.push(numbered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
    } else blocks.push(row ? `<p>${inlineHtml(row)}</p>` : '<p><br></p>');
  }
  return blocks.join('');
}

const BLOCKS = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'TABLE',
  'BLOCKQUOTE',
  'PRE',
  'FIGURE',
]);

/** Wraps text in a marker, keeping surrounding spaces outside it (`** a **` is not bold). */
function wrap(text: string, marker: string) {
  const inner = text.trim();
  if (!inner) return text;
  const lead = text.slice(0, text.indexOf(inner));
  const tail = text.slice(text.indexOf(inner) + inner.length);
  return `${lead}${marker}${inner.replace(/\n/g, ' ')}${marker}${tail}`;
}

function inlineText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE)
    return (node.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\n/g, ' ');
  if (!(node instanceof HTMLElement)) return '';
  const children = () => Array.from(node.childNodes).map(inlineText).join('');
  switch (node.tagName) {
    case 'BR':
      return '\n';
    case 'STRONG':
    case 'B':
      return wrap(children(), '**');
    case 'EM':
    case 'I':
      return wrap(children(), '*');
    case 'A': {
      const href = node.getAttribute('href') ?? '';
      const label = children()
        .replace(/[[\]\n]/g, ' ')
        .trim();
      return /^https:\/\//.test(href) && label ? `[${label}](${href})` : children();
    }
    case 'IMG': {
      const id = node.getAttribute('data-file-id');
      const alt = (node.getAttribute('alt') ?? 'Ảnh bài viết').replace(/[[\]\n]/g, ' ');
      return id ? `\n![${alt}](file:${id})\n` : '';
    }
    default:
      return children();
  }
}

const lines = (text: string) => text.split('\n').map((line) => line.replace(/\s+$/, ''));

function blockLines(root: Node): string[] {
  const out: string[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) out.push(...lines(buffer));
    buffer = '';
  };
  for (const child of Array.from(root.childNodes)) {
    if (!(child instanceof HTMLElement) || !BLOCKS.has(child.tagName)) {
      buffer += inlineText(child);
      continue;
    }
    flush();
    const tag = child.tagName;
    if (tag === 'UL' || tag === 'OL') {
      let n = 1;
      for (const item of Array.from(child.querySelectorAll(':scope > li'))) {
        const text = inlineText(item).replace(/\n+/g, ' ').trim();
        out.push(`${tag === 'OL' ? `${n++}.` : '-'} ${text}`);
      }
    } else if (tag === 'TABLE') {
      const cells = Array.from(child.querySelectorAll('tr')).map((tr) =>
        Array.from(tr.querySelectorAll('th,td')).map((cell) =>
          inlineText(cell).replace(/\n+/g, ' ').replace(/\|/g, '/').trim(),
        ),
      );
      if (cells.length) out.push(...serializeArticleTable(cells).split('\n'));
    } else if (/^H[1-6]$/.test(tag)) {
      const text = inlineText(child).replace(/\n+/g, ' ').trim();
      if (text) out.push(`## ${text}`);
    } else if (Array.from(child.children).some((inner) => BLOCKS.has(inner.tagName))) {
      out.push(...blockLines(child));
    } else {
      const text = inlineText(child);
      out.push(...(text.trim() ? lines(text) : ['']));
    }
  }
  flush();
  return out;
}

export function htmlToArticle(root: HTMLElement): string {
  const out = blockLines(root);
  while (out.length && !out[out.length - 1]) out.pop();
  while (out.length && !out[0]) out.shift();
  return out.join('\n');
}
