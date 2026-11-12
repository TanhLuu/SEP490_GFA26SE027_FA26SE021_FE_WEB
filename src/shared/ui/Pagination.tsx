import { PageSizeSelect, PageStepButton } from './ListToolbar';

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalCount?: number;
  /** Accepted for newer callers; the restored presentation keeps the original summary. */
  displayedCount?: number;
  disabled?: boolean;
  controlsBesideSummary?: boolean;
  onPageChange: (page: number) => void;
  /** Rows per page; with `onPageSizeChange` the footer offers 20–50 rows. */
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
}

/** Server-driven pagination: previous/next with current page and total records. */
export function Pagination({
  page,
  totalPages,
  totalCount,
  disabled,
  controlsBesideSummary = false,
  onPageChange,
  pageSize,
  onPageSizeChange,
}: PaginationProps) {
  const lastPage = Math.max(totalPages, 1);
  return (
    <nav
      aria-label="Phân trang"
      className={`flex flex-wrap items-center gap-3 px-4 py-3 text-[13.5px] text-fg-secondary ${controlsBesideSummary ? 'justify-start' : 'justify-between'}`}
    >
      <p className="tabular-nums">
        {totalCount !== undefined ? `${totalCount.toLocaleString('vi-VN')} bản ghi` : null}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {pageSize && onPageSizeChange ? (
          <PageSizeSelect value={pageSize} onChange={onPageSizeChange} />
        ) : null}
        <PageStepButton
          direction="previous"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
        />
        <span className="min-w-16 text-center tabular-nums">
          Trang {page}/{lastPage}
        </span>
        <PageStepButton
          direction="next"
          disabled={disabled || page >= lastPage}
          onClick={() => onPageChange(page + 1)}
        />
      </div>
    </nav>
  );
}
