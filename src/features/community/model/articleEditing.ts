export interface EditorSelection {
  start: number;
  end: number;
}

export interface EditableArticleTable extends EditorSelection {
  cells: string[][];
}

const tableCells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

export function articleTables(value: string): EditableArticleTable[] {
  const lines = value.split('\n');
  const offsets: number[] = [];
  let offset = 0;
  for (const line of lines) {
    offsets.push(offset);
    offset += line.length + 1;
  }
  const tables: EditableArticleTable[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i] ?? '';
    if (!line.includes('|')) continue;
    const separator = tableCells(lines[i + 1] ?? '');
    if (!separator.every((cell) => /^:?-{3,}:?$/.test(cell))) continue;
    const start = offsets[i] ?? 0;
    const cells = [tableCells(line)];
    i += 2;
    while (i < lines.length && lines[i]?.includes('|')) {
      cells.push(tableCells(lines[i] ?? ''));
      i++;
    }
    const last = i - 1;
    const columns = Math.max(...cells.map((row) => row.length));
    tables.push({
      start,
      end: (offsets[last] ?? value.length) + (lines[last]?.length ?? 0),
      cells: cells.map((row) => Array.from({ length: columns }, (_, col) => row[col] ?? '')),
    });
    i--;
  }
  return tables;
}

export function serializeArticleTable(cells: string[][]): string {
  const row = (values: string[]) => `| ${values.map((cell) => cell.trim()).join(' | ')} |`;
  const header = cells[0] ?? [];
  return [row(header), row(header.map(() => '---')), ...cells.slice(1).map(row)].join('\n');
}

export function formatArticleLines(value: string, selection: EditorSelection, numbered: boolean) {
  const start = selection.start === 0 ? 0 : value.lastIndexOf('\n', selection.start - 1) + 1;
  const selectionEnd =
    selection.end > selection.start && value[selection.end - 1] === '\n'
      ? selection.end - 1
      : selection.end;
  const nextBreak = value.indexOf('\n', selectionEnd);
  const end = nextBreak < 0 ? value.length : nextBreak;
  const lines = value.slice(start, end).split('\n');
  const marked = numbered ? /^\d+\. / : /^[-*] /;
  const remove = lines.every((line) => marked.test(line));
  const text = lines
    .map((line, index) => {
      const clean = line.replace(/^(?:[-*] |\d+\. )/, '');
      return remove ? clean : `${numbered ? `${index + 1}.` : '-'} ${clean || 'Nội dung'}`;
    })
    .join('\n');
  return { start, end, text };
}
