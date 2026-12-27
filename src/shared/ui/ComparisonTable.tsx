import type { ReactNode } from 'react';

/** Current → proposed values of a change request; on a phone each field is one card. */
export function ComparisonTable({
  rows,
}: {
  rows: readonly { key: string; label: string; current: ReactNode; proposed: ReactNode }[];
}) {
  if (rows.length === 0) return null;
  return (
    <table className="stack-table w-full text-left text-body">
      <thead className="text-caption text-fg-secondary">
        <tr>
          <th className="py-2 pr-4 font-medium">Thông tin</th>
          <th className="py-2 pr-4 font-medium">Hiện tại</th>
          <th className="py-2 font-medium">Đề nghị</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.key}>
            <td className="py-2 pr-4 font-medium">{row.label}</td>
            <td data-label="Hiện tại" className="py-2 pr-4 text-fg-secondary">
              {row.current}
            </td>
            <td data-label="Đề nghị" className="py-2 font-semibold">
              {row.proposed}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
