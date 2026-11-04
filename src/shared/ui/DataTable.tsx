import type { ReactNode } from 'react';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  /** Hidden below the `md` breakpoint to keep narrow screens readable. */
  hideOnMobile?: boolean;
  align?: 'left' | 'center' | 'right';
}

export interface DataTableProps<T> {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  selectedRowKey?: string | null;
}

/** Server-paged data table; scrolls horizontally instead of overflowing the page on small screens. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  selectedRowKey,
}: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] border-collapse text-left text-body">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-subtle">
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={[
                  'px-5 py-3 text-caption font-semibold tracking-wide text-fg-secondary uppercase',
                  column.align === 'center' ? 'text-center' : '',
                  column.align === 'right' ? 'text-right' : '',
                  column.hideOnMobile ? 'hidden md:table-cell' : '',
                ].join(' ')}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              aria-selected={
                selectedRowKey === undefined ? undefined : selectedRowKey === rowKey(row)
              }
              className={
                selectedRowKey === rowKey(row)
                  ? 'align-top bg-primary-subtle'
                  : 'align-top hover:bg-subtle/60'
              }
            >
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={[
                    'px-5 py-3 text-fg',
                    column.align === 'center' ? 'text-center' : '',
                    column.align === 'right' ? 'text-right' : '',
                    column.hideOnMobile ? 'hidden md:table-cell' : '',
                  ].join(' ')}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
