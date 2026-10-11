import { useCallback, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { insightsApi } from '../api/insightsApi';
import {
  AUDIT_CATEGORIES,
  AUDIT_RESULTS,
  type AuditCategory,
  type AuditEvent,
  type AuditFilter,
  type AuditResult,
  type InsightsScope,
} from '../model/contracts';
import { defaultPeriodDays, insightsErrorMessage, toPeriod } from '../model/insightsModel';
import { ExportRequests } from './InsightsUi';

const CATEGORY_LABELS: Record<AuditCategory, string> = {
  SECURITY: 'Bảo mật',
  BUSINESS: 'Nghiệp vụ',
  ADMIN: 'Quản trị',
  PAYMENT: 'Thanh toán',
  PRIVILEGED_ACCESS: 'Truy cập đặc quyền',
};

const RESULT_TONE: Record<AuditResult, 'success' | 'danger' | 'warning'> = {
  SUCCESS: 'success',
  FAILURE: 'danger',
  DENIED: 'warning',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE_SIZE = 50;

interface Draft {
  from: string;
  to: string;
  category: string;
  result: string;
  action: string;
  resourceType: string;
  resourceId: string;
  actorId: string;
  correlationId: string;
}

const initialDraft = (): Draft => ({
  ...defaultPeriodDays(7),
  category: '',
  result: '',
  action: '',
  resourceType: '',
  resourceId: '',
  actorId: '',
  correlationId: '',
});

/**
 * Audit search with the published filters. Correlation tracing is the same search filtered by
 * `CorrelationId` within the period (no separate trace endpoint exists). Metadata is shown verbatim.
 */
export function AuditView({ scope, canExport }: { scope: InsightsScope; canExport: boolean }) {
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [filter, setFilter] = useState<AuditFilter | null>(
    () => buildFilter(initialDraft()).filter,
  );
  const tenantKey = scope.type === 'tenant' ? scope.tenantId : null;
  const loader = useCallback(
    (signal: AbortSignal) =>
      filter
        ? insightsApi.audit(
            tenantKey ? { type: 'tenant', tenantId: tenantKey } : { type: 'admin' },
            filter,
            signal,
          )
        : Promise.resolve(null),
    [tenantKey, filter],
  );
  const events = useAsyncResource(loader);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const built = buildFilter(draft);
    setErrors(built.errors);
    if (built.filter) setFilter(built.filter);
  }

  function traceCorrelation(correlationId: string) {
    const next = { ...draft, correlationId };
    setDraft(next);
    const built = buildFilter(next);
    setErrors(built.errors);
    if (built.filter) setFilter(built.filter);
  }

  const page = events.data;
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Bộ lọc">
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <TextField
              label="Từ ngày"
              type="date"
              value={draft.from}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            />
            <TextField
              label="Đến ngày"
              type="date"
              value={draft.to}
              error={errors.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            />
            <SelectField
              label="Nhóm"
              value={draft.category}
              placeholder="Tất cả"
              options={AUDIT_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }))}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            />
            <SelectField
              label="Kết quả"
              value={draft.result}
              placeholder="Tất cả"
              options={AUDIT_RESULTS.map((value) => ({ value, label: value }))}
              onChange={(e) => setDraft({ ...draft, result: e.target.value })}
            />
            <TextField
              label="Hành động (chính xác)"
              value={draft.action}
              maxLength={200}
              onChange={(e) => setDraft({ ...draft, action: e.target.value })}
            />
            <TextField
              label="Loại tài nguyên (chính xác)"
              value={draft.resourceType}
              maxLength={200}
              onChange={(e) => setDraft({ ...draft, resourceType: e.target.value })}
            />
            <TextField
              label="Mã tài nguyên"
              value={draft.resourceId}
              error={errors.resourceId}
              onChange={(e) => setDraft({ ...draft, resourceId: e.target.value })}
            />
            <TextField
              label="Mã người thực hiện"
              value={draft.actorId}
              error={errors.actorId}
              onChange={(e) => setDraft({ ...draft, actorId: e.target.value })}
            />
            <TextField
              label="Mã tương quan (correlation)"
              value={draft.correlationId}
              error={errors.correlationId}
              onChange={(e) => setDraft({ ...draft, correlationId: e.target.value })}
            />
          </div>
          <p className="text-caption text-fg-muted">
            Ngày tính theo giờ UTC, tối đa 366 ngày. Các mã phải đúng định dạng UUID.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="outline">
              Tìm
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                const reset = initialDraft();
                setDraft(reset);
                setErrors({});
                setFilter(buildFilter(reset).filter);
              }}
            >
              Đặt lại
            </Button>
          </div>
        </form>
      </Panel>
      <Panel flush title="Sự kiện kiểm toán">
        {events.status === 'error' && !events.data ? (
          <ErrorBlock
            error={events.error}
            message={insightsErrorMessage(events.error)}
            onRetry={events.reload}
          />
        ) : !page ? (
          <LoadingBlock label="Đang tải nhật ký…" />
        ) : page.items.length === 0 ? (
          <EmptyBlock icon="shield" title="Không có sự kiện phù hợp" />
        ) : (
          <>
            <DataTable<AuditEvent>
              caption="Nhật ký kiểm toán"
              rows={page.items}
              rowKey={(row) => row.auditEventId}
              columns={[
                { header: 'Thời điểm', cell: (row) => formatDateTime(row.occurredAt) ?? '—' },
                {
                  header: 'Hành động',
                  cell: (row) => (
                    <div>
                      <p className="font-semibold">{row.action}</p>
                      <p className="text-caption text-fg-secondary">
                        {CATEGORY_LABELS[row.category] ?? row.category} · {row.resourceType}
                        {row.resourceId ? ` ${row.resourceId}` : ''}
                      </p>
                    </div>
                  ),
                },
                {
                  header: 'Người thực hiện',
                  hideOnMobile: true,
                  cell: (row) => (
                    <span className="break-all text-caption">
                      {row.actorType}
                      {row.actorId ? ` · ${row.actorId}` : ''}
                    </span>
                  ),
                },
                {
                  header: 'Liên kết sự kiện',
                  cell: (row) => (
                    <StatusBadge label={row.result} tone={RESULT_TONE[row.result] ?? 'neutral'} />
                  ),
                },
                {
                  header: 'Liên kết sự kiện',
                  hideOnMobile: true,
                  cell: (row) => (
                    <div className="flex flex-col gap-1">
                      {row.correlationId ? (
                        <button
                          type="button"
                          className="text-left text-caption text-primary underline"
                          onClick={() => traceCorrelation(row.correlationId ?? '')}
                        >
                          Xem sự kiện cùng mã
                        </button>
                      ) : null}
                      {row.metadata ? (
                        <details>
                          <summary className="cursor-pointer text-caption">Metadata</summary>
                          <pre className="max-w-md overflow-x-auto whitespace-pre-wrap break-all text-caption">
                            {row.metadata}
                          </pre>
                        </details>
                      ) : null}
                      {row.ipAddress ? (
                        <span className="text-caption text-fg-muted">IP {row.ipAddress}</span>
                      ) : null}
                    </div>
                  ),
                },
              ]}
            />
            <Pagination
              page={page.page}
              totalPages={Math.ceil(page.total / Math.max(page.size, 1))}
              totalCount={page.total}
              disabled={events.status === 'loading'}
              onPageChange={(next) =>
                setFilter((current) => (current ? { ...current, page: next } : current))
              }
            />
          </>
        )}
      </Panel>
      {canExport && filter ? (
        <Panel
          title="Xuất nhật ký (CSV)"
          description="Xuất toàn bộ sự kiện khớp bộ lọc hiện tại (tối đa 5.000 dòng; vượt quá sẽ không tạo được tệp)."
        >
          <ExportRequests
            scope={scope}
            kind="audit"
            label="Yêu cầu xuất CSV"
            queue={(signal) => insightsApi.queueAuditExport(scope, filter, signal)}
          />
        </Panel>
      ) : null}
      {events.status === 'error' && events.data ? (
        <Alert tone="danger">{insightsErrorMessage(events.error)}</Alert>
      ) : null}
    </div>
  );
}

function buildFilter(draft: Draft): {
  filter: AuditFilter | null;
  errors: Partial<Record<keyof Draft, string>>;
} {
  const errors: Partial<Record<keyof Draft, string>> = {};
  const period = toPeriod(draft.from, draft.to);
  if (!period) errors.to = 'Khoảng thời gian không hợp lệ (tối đa 366 ngày).';
  for (const key of ['resourceId', 'actorId', 'correlationId'] as const) {
    const value = draft[key].trim();
    if (value && !UUID.test(value)) errors[key] = 'Mã phải đúng định dạng UUID.';
  }
  if (!period || Object.keys(errors).length > 0) return { filter: null, errors };
  const text = (value: string) => value.trim() || null;
  return {
    errors,
    filter: {
      start: period.start,
      end: period.end,
      category: (draft.category || null) as AuditCategory | null,
      action: text(draft.action),
      resourceType: text(draft.resourceType),
      resourceId: text(draft.resourceId),
      actorId: text(draft.actorId),
      result: (draft.result || null) as AuditResult | null,
      correlationId: text(draft.correlationId),
      page: 1,
      size: PAGE_SIZE,
    },
  };
}
