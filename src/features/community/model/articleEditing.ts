export function serializeArticleTable(cells: string[][]): string {
  const row = (values: string[]) => `| ${values.map((cell) => cell.trim()).join(' | ')} |`;
  const header = cells[0] ?? [];
  return [row(header), row(header.map(() => '---')), ...cells.slice(1).map(row)].join('\n');
}
