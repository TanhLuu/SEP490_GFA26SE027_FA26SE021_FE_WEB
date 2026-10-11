import { useCallback, useState, type FormEvent } from 'react';
import { useAuth } from '@/core/auth';
import { usePlatformAuthority } from '@/features/accessControl/hooks/authorityContext';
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
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { readAuditActorNames, type AuditActorName } from '../api/auditActorsApi';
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
import { DateRangeFields, ExportRequests } from './InsightsUi';

const CATEGORY_LABELS: Record<AuditCategory, string> = {
  SECURITY: 'Bảo mật',
  BUSINESS: 'Hoạt động nghiệp vụ',
  ADMIN: 'Quản lý hệ thống và hiệp hội',
  PAYMENT: 'Thanh toán',
  PRIVILEGED_ACCESS: 'Truy cập bằng quyền quản trị',
};

const RESULT_TONE: Record<AuditResult, 'success' | 'danger' | 'warning'> = {
  SUCCESS: 'success',
  FAILURE: 'danger',
  DENIED: 'warning',
};

const RESULT_LABELS: Record<AuditResult, string> = {
  SUCCESS: 'Thành công',
  FAILURE: 'Thất bại',
  DENIED: 'Bị từ chối',
};
const ACTION_LABELS: Record<string, string> = {
  Tenant_CLOSING: 'Bắt đầu đóng hiệp hội',
  Tenant_CLOSED: 'Đóng hiệp hội',
  Tenant_ACTIVE: 'Hiệp hội chuyển sang hoạt động',
  Tenant_PENDING_PAYMENT: 'Hiệp hội chờ thanh toán',
  Tenant_EXPIRED: 'Hiệp hội hết kỳ đăng ký',
  Tenant_SUSPENDED: 'Tạm đình chỉ hiệp hội (lịch sử)',
  AUDIT_SEARCH: 'Truy cập nhật ký hiệp hội bằng quyền quản trị nền tảng',
  REPORT_EXPORT_REQUEST: 'Yêu cầu xuất báo cáo',
  AUDIT_EXPORT_REQUEST: 'Yêu cầu xuất nhật ký',
  LOGIN_FAILED: 'Đăng nhập thất bại',
};
const ACTOR_LABELS = { ACCOUNT: 'Tài khoản', SYSTEM: 'Hệ thống', PROVIDER: 'Dịch vụ tích hợp' };
const RESOURCE_LABELS: Record<string, string> = {
  Tenant: 'Hiệp hội',
  Insights: 'Báo cáo và nhật ký',
  ExportJob: 'Yêu cầu xuất tệp',
  ACCOUNT: 'Tài khoản',
};

const PAGE_SIZE = 50;

interface Draft {
  from: string;
  to: string;
  category: string;
  result: string;
}

const initialDraft = (): Draft => ({
  ...defaultPeriodDays(7),
  category: '',
  result: '',
});

/** User-facing filters are applied server-side; technical identifiers remain in event details. */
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
  const { account, status: authStatus } = useAuth();
  const authority = usePlatformAuthority();
  const canReadActorNames =
    authStatus === 'authenticated' &&
    scope.type === 'admin' &&
    authority?.scopeType === 'PLATFORM' &&
    authority.permissions.includes('iam.accounts.read');
  const actorKey = [
    ...new Set(
      (events.data?.items ?? []).flatMap((row) =>
        row.actorType === 'ACCOUNT' && row.actorId && row.actorId !== account?.id
          ? [row.actorId]
          : [],
      ),
    ),
  ]
    .sort()
    .join(',');
  const nameLoader = useCallback(
    (signal: AbortSignal) =>
      canReadActorNames
        ? readAuditActorNames(actorKey ? actorKey.split(',') : [], signal)
        : Promise.resolve<Record<string, AuditActorName>>({}),
    [canReadActorNames, actorKey],
  );
  const actorNames = useAsyncResource(nameLoader);

  function actorLabel(row: AuditEvent) {
    if (row.actorType !== 'ACCOUNT') return ACTOR_LABELS[row.actorType] ?? row.actorType;
    if (!row.actorId) return 'Không ghi nhận người thực hiện';
    if (row.actorId === account?.id && account.displayName.trim()) return account.displayName;
    // Never show previously loaded admin names after authority has changed.
    if (!canReadActorNames) return 'Chưa lấy được tên tài khoản';
    const resolved = actorNames.data?.[row.actorId];
    if (resolved?.displayName) return resolved.displayName;
    if (actorNames.status === 'loading') return 'Đang tải tên…';
    return resolved?.status === 'NOT_FOUND'
      ? 'Tài khoản không còn tồn tại'
      : 'Chưa lấy được tên tài khoản';
  }

  function reloadAudit() {
    events.reload();
    actorNames.reload();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const built = buildFilter(draft);
    setErrors(built.errors);
    if (built.filter) setFilter(built.filter);
  }

  const page = events.data;
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Bộ lọc">
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <DateRangeFields
            from={draft.from}
            to={draft.to}
            error={errors.to}
            onChange={(range) => {
              setDraft((current) => ({ ...current, ...range }));
              setErrors({});
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Loại hoạt động"
              value={draft.category}
              placeholder="Tất cả loại hoạt động"
              options={AUDIT_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }))}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            />
            <SelectField
              label="Kết quả"
              value={draft.result}
              placeholder="Tất cả kết quả"
              options={AUDIT_RESULTS.map((value) => ({ value, label: RESULT_LABELS[value] }))}
              onChange={(e) => setDraft({ ...draft, result: e.target.value })}
            />
          </div>
          <p className="text-caption text-fg-muted">
            Chọn “Áp dụng bộ lọc” để cập nhật danh sách. Mặc định hiển thị 7 ngày gần đây.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="outline">
              Áp dụng bộ lọc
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
              Xóa bộ lọc
            </Button>
          </div>
        </form>
      </Panel>
      <Panel
        flush
        title="Hoạt động đã ghi nhận"
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={events.status === 'loading'}
            onClick={reloadAudit}
          >
            {events.status === 'loading' ? 'Đang tải nhật ký…' : 'Tải lại nhật ký'}
          </Button>
        }
      >
        {filter ? (
          <p className="px-5 py-3 text-caption text-fg-secondary">
            Bộ lọc đang áp dụng:{' '}
            {new Date(filter.start).toLocaleDateString('vi-VN', { timeZone: 'UTC' })}
            {' – '}
            {new Date(Date.parse(filter.end) - 1).toLocaleDateString('vi-VN', { timeZone: 'UTC' })}
            {' · '}
            {filter.category ? CATEGORY_LABELS[filter.category] : 'Tất cả loại hoạt động'}
            {' · '}
            {filter.result ? RESULT_LABELS[filter.result] : 'Tất cả kết quả'}
          </p>
        ) : null}
        {scope.type === 'admin' && page?.synchronization ? (
          <div className="px-5 py-3" role="status">
            {page.synchronization.status === 'UPDATED' ? (
              <p className="text-caption text-fg-secondary">
                Cập nhật hoạt động quản lý hiệp hội lúc{' '}
                {formatDateTime(page.synchronization.lastSynchronizedAt) ?? '—'}. Hoạt động từ các
                dịch vụ khác có thể hiển thị chậm hơn.
              </p>
            ) : (
              <Alert tone="warning">
                {page.synchronization.status === 'UNAVAILABLE'
                  ? 'Chưa cập nhật được hoạt động quản lý hiệp hội. Bạn vẫn có thể xem nhật ký đã ghi nhận và thử tải lại sau.'
                  : 'Nhật ký quản lý hiệp hội chưa được cập nhật trực tiếp. Danh sách hiện chỉ gồm hoạt động đã ghi nhận.'}
              </Alert>
            )}
          </div>
        ) : null}
        {events.status === 'error' && !events.data ? (
          <ErrorBlock
            error={events.error}
            message={insightsErrorMessage(events.error)}
            onRetry={reloadAudit}
          />
        ) : !page ? (
          <LoadingBlock label="Đang tải nhật ký…" />
        ) : page.items.length === 0 ? (
          <EmptyBlock
            icon="shield"
            title="Không có hoạt động trong khoảng ngày và bộ lọc đã chọn"
          />
        ) : (
          <>
            <DataTable<AuditEvent>
              caption={scope.type === 'admin' ? 'Nhật ký hoạt động' : 'Nhật ký kiểm toán'}
              rows={page.items}
              rowKey={(row) => row.auditEventId}
              columns={[
                { header: 'Thời điểm', cell: (row) => formatDateTime(row.occurredAt) ?? '—' },
                {
                  header: 'Hành động',
                  cell: (row) => (
                    <div>
                      <p className="font-semibold">{ACTION_LABELS[row.action] ?? row.action}</p>
                      <p className="text-caption text-fg-secondary">
                        {CATEGORY_LABELS[row.category] ?? row.category} ·{' '}
                        {RESOURCE_LABELS[row.resourceType] ?? row.resourceType}
                      </p>
                    </div>
                  ),
                },
                {
                  header: 'Người thực hiện',
                  hideOnMobile: true,
                  cell: (row) => <span className="break-all text-caption">{actorLabel(row)}</span>,
                },
                {
                  header: 'Kết quả',
                  cell: (row) => (
                    <StatusBadge
                      label={RESULT_LABELS[row.result] ?? row.result}
                      tone={RESULT_TONE[row.result] ?? 'neutral'}
                    />
                  ),
                },
                {
                  header: 'Chi tiết',
                  hideOnMobile: true,
                  cell: (row) => (
                    <div className="flex flex-col gap-1">
                      <details>
                        <summary className="cursor-pointer text-caption text-primary">
                          Xem chi tiết
                        </summary>
                        <dl className="max-w-md break-all text-caption text-fg-secondary">
                          <dt>Phạm vi</dt>
                          <dd>{row.tenantId ? `Hiệp hội · ${row.tenantId}` : 'Nền tảng'}</dd>
                          <dt>Mã hành động</dt>
                          <dd>{row.action}</dd>
                          <dt>Mã tài nguyên</dt>
                          <dd>{row.resourceId ?? 'Không ghi nhận'}</dd>
                          <dt>Mã người thực hiện</dt>
                          <dd>{row.actorId ?? 'Không ghi nhận'}</dd>
                          <dt>Mã tương quan</dt>
                          <dd>{row.correlationId ?? 'Dịch vụ nguồn không ghi mã'}</dd>
                          <dt>Đồng bộ vào nhật ký</dt>
                          <dd>{formatDateTime(row.ingestedAt) ?? '—'}</dd>
                        </dl>
                      </details>
                      {row.metadata ? (
                        <details>
                          <summary className="cursor-pointer text-caption">Dữ liệu bổ sung</summary>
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
          description="Tải nhật ký theo bộ lọc đã áp dụng, gồm cả các trang khác. Mỗi tệp tối đa 5.000 dòng; nếu vượt quá, hãy chọn khoảng ngày ngắn hơn."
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
  if (!period)
    errors.to =
      'Chọn đủ hai ngày, ngày kết thúc không trước ngày bắt đầu và khoảng ngày tối đa 366 ngày.';
  if (!period) return { filter: null, errors };
  return {
    errors,
    filter: {
      start: period.start,
      end: period.end,
      category: (draft.category || null) as AuditCategory | null,
      action: null,
      resourceType: null,
      resourceId: null,
      actorId: null,
      result: (draft.result || null) as AuditResult | null,
      correlationId: null,
      page: 1,
      size: PAGE_SIZE,
    },
  };
}
