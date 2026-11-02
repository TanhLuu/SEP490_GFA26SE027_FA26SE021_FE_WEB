import { ReloadButton } from '@/shared/ui/ReloadButton';
import { useState, type ReactNode } from 'react';
import { Button, Alert, Spinner } from '@/shared/ui';
import { getErrorMessage, type AppError } from '@/core/errors';
import { text, type Row } from '@/shared/types/records';
import { ConfirmDialog } from './ConfirmDialog';
import { SmartText } from './ExpandableText';

export function RecordPanel({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="bizconnect-card rounded-lg border border-border bg-surface p-4 shadow-card md:p-6">
      <h2 className="mb-4 text-h3 font-semibold text-fg">{title}</h2>
      {children}
    </section>
  );
}

export function RecordFacts({
  value,
  fields,
  renderValue,
}: {
  value: Row;
  fields: Record<string, string>;
  renderValue?: (key: string) => ReactNode;
}) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {Object.entries(fields)
        .filter(([key]) => text(value, key))
        .map(([key, label]) => (
          <div key={key} className="min-w-0">
            <dt className="text-caption text-fg-muted font-medium">{label}</dt>
            <dd className="break-words whitespace-pre-wrap text-body text-fg mt-0.5">
              <SmartText
                value={renderValue ? renderValue(key) : text(value, key)}
                maxLength={130}
              />
            </dd>
          </div>
        ))}
    </dl>
  );
}
export function ResourceFeedback({
  loading,
  busy,
  error,
  reload,
  message,
}: {
  loading: boolean;
  busy: boolean;
  error?: AppError;
  message?: string;
  reload: () => void;
}) {
  return (
    <>
      {loading || busy ? (
        <div role="status" className="flex gap-2 p-4">
          <Spinner />
          Đang xử lý…
        </div>
      ) : null}
      {error ? (
        <Alert tone="danger">
          <div className="flex w-full flex-wrap items-center gap-3">
            <span className="min-w-0 flex-1">
              {message ??
                (error.code === 'CONCURRENCY_CONFLICT'
                  ? 'Dữ liệu đã thay đổi. Tải lại, kiểm tra và thực hiện lại thao tác.'
                  : getErrorMessage(error))}
            </span>
            <ReloadButton
              className="ml-auto"
              variant="outline"
              onClick={reload}
              refreshing={loading}
            >
              Tải lại dữ liệu
            </ReloadButton>
          </div>
        </Alert>
      ) : null}
    </>
  );
}
export function ConfirmAction({
  title,
  onConfirm,
  disabled = false,
}: {
  title: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="danger" disabled={disabled} onClick={() => setOpen(true)}>
        {title}
      </Button>
      <ConfirmDialog
        open={open}
        title={title}
        confirmLabel="Xác nhận"
        confirmDisabled={disabled}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          onConfirm();
        }}
      />
    </>
  );
}
export function PageControls({
  page,
  total,
  displayedCount,
  pageSize = 20,
  onPage,
  disabled = false,
}: {
  page: number;
  total: number;
  displayedCount?: number;
  pageSize?: number;
  onPage: (page: number) => void;
  disabled?: boolean;
}) {
  return (
    <nav aria-label="Phân trang" className="flex items-center gap-3 py-4">
      <Button variant="outline" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
        Trước
      </Button>
      <span className={displayedCount !== undefined ? 'sa-pagination-count' : undefined}>
        {displayedCount !== undefined ? `Hiển thị ${displayedCount} trong tổng ${total} · ` : ''}
        Trang {page}
        {displayedCount === undefined ? ` · ${total} kết quả` : ''}
      </span>
      <Button
        variant="outline"
        disabled={disabled || page * pageSize >= total}
        onClick={() => onPage(page + 1)}
      >
        Sau
      </Button>
    </nav>
  );
}
