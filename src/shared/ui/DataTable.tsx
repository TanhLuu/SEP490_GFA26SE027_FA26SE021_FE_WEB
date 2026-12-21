import type { ReactNode } from 'react';
import { TableRow } from './TableRow';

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
  /** Existing detail route; the primary cell should retain its real link. */
  rowHref?: (row: T) => string;
  /**
   * Opens a row with a click anywhere on it. Keep a link in one cell for keyboard and screen
   * reader users; this only enlarges the pointer target.
   */
  onRowClick?: (row: T) => void;
}

/** Server-paged data table; scrolls horizontally instead of overflowing the page on small screens. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  selectedRowKey,
  onRowClick,
  rowHref,
}: DataTableProps<T>) {
  return (
    <div className="list-scroll min-h-0 flex-1 overflow-auto [scrollbar-width:thin]">
      <table className="w-full min-w-[36rem] border-collapse text-left text-body">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-subtle">
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={[
                  'sticky top-0 z-[1] bg-subtle px-4 py-2.5 text-[12.5px] font-semibold whitespace-nowrap text-fg-secondary shadow-[inset_0_-1px_0_var(--color-border)]',
                  column.align === 'center' ? 'text-center' : '',
                  column.align === 'right' ? 'text-right' : '',
                  column.hideOnMobile ? 'hidden md:table-cell' : '',
                ].join(' ')}
              >
                {column.header || <span className="sr-only">Thao tác</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <TableRow
              key={rowKey(row)}
              href={rowHref?.(row)}
              onOpen={onRowClick ? () => onRowClick(row) : undefined}
              aria-selected={
                selectedRowKey === undefined ? undefined : selectedRowKey === rowKey(row)
              }
              className={`${selectedRowKey === rowKey(row) ? 'bg-primary-subtle' : ''}`}
            >
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={[
                    'px-4 py-3 align-middle text-sm text-fg',
                    column.align === 'center' ? 'text-center' : '',
                    column.align === 'right' ? 'text-right' : '',
                    column.hideOnMobile ? 'hidden md:table-cell' : '',
                  ].join(' ')}
                >
                  {column.cell(row)}
                </td>
              ))}
            </TableRow>
          ))}
        </tbody>
      </table>
    </div>
  );
}
