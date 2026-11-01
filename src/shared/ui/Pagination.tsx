import { Button } from './Button';

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalCount?: number;
  /** Actual rows rendered by the caller; never inferred from the page size. */
  displayedCount?: number;
  disabled?: boolean;
  controlsBesideSummary?: boolean;
  onPageChange: (page: number) => void;
}

/** Server-driven pagination: previous/next with current page and total records. */
export function Pagination({
  page,
  totalPages,
  totalCount,
  displayedCount,
  disabled,
  controlsBesideSummary = false,
  onPageChange,
}: PaginationProps) {
  const lastPage = Math.max(totalPages, 1);
  return (
    <nav
      aria-label="Phân trang"
      className={`flex flex-wrap items-center gap-3 px-5 py-3 text-body text-fg-secondary ${controlsBesideSummary ? 'justify-start' : 'justify-between'}`}
    >
      <p>
        {displayedCount !== undefined && totalCount !== undefined ? (
          <>
            Hiển thị {displayedCount} trong tổng {totalCount} · Trang {page} / {lastPage}
          </>
        ) : (
          <>
            Trang {page} / {lastPage}
            {totalCount !== undefined ? ` · ${totalCount} bản ghi` : ''}
          </>
        )}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          {displayedCount !== undefined ? 'Trước' : 'Trang trước'}
        </Button>
        <Button
          variant="outline"
          disabled={disabled || page >= lastPage}
          onClick={() => onPageChange(page + 1)}
        >
          {displayedCount !== undefined ? 'Sau' : 'Trang sau'}
        </Button>
      </div>
    </nav>
  );
}
