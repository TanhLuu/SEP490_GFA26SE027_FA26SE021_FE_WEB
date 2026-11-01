import { ReloadButton } from '@/shared/ui/ReloadButton';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/core/auth';
import { usePlatformAuthority } from '@/features/accessControl/hooks/authorityContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { readAuditActorNames, type AuditActorName } from '../api/auditActorsApi';
import { insightsApi } from '../api/insightsApi';
import {
  type AuditCategory,
  type AuditEvent,
  type AuditFilter,
  type AuditResult,
  type InsightsScope,
} from '../model/contracts';
import { defaultPeriodDays, insightsErrorMessage, toPeriod } from '../model/insightsModel';
import { AuditDetailModal } from './AuditDetailModal';
import { AuditFilterBar, type AuditDraft } from './AuditFilterBar';
import { TenantAuditFilterBar } from './TenantAuditFilterBar';
import { ExportRequests } from './InsightsUi';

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

const initialDraft = (): AuditDraft => ({
  ...defaultPeriodDays(7),
  category: '',
  result: '',
});

/** User-facing filters are applied server-side; technical identifiers remain in event details. */
export function AuditView({ scope, canExport }: { scope: InsightsScope; canExport: boolean }) {
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);
  const [draft, setDraft] = useState<AuditDraft>(initialDraft);
  const [searchQuery, setSearchQuery] = useState('');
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

  function handleApplyFilter(newDraft: AuditDraft) {
    setDraft(newDraft);
    const built = buildFilter(newDraft);
    if (built.filter) setFilter({ ...built.filter, search: searchQuery.trim() || null });
  }

  function handleReset() {
    const reset = initialDraft();
    setDraft(reset);
    setSearchQuery('');
    setFilter(buildFilter(reset).filter);
  }

  const page = events.data;
  const FilterBar = scope.type === 'tenant' ? TenantAuditFilterBar : AuditFilterBar;

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter((current) => {
        const search = searchQuery.trim() || null;
        return current && current.search !== search ? { ...current, search, page: 1 } : current;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      <div className="sa-filter-results flex flex-col gap-6">
        <div className="sa-filter-section">
          <FilterBar
            draft={draft}
            onApplyFilter={handleApplyFilter}
            onReset={handleReset}
            onReload={reloadAudit}
            isLoading={events.status === 'loading'}
            totalCount={page?.total}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        </div>
        <Panel
          flush
          title="Hoạt động đã ghi nhận"
          actions={
            <ReloadButton
              type="button"
              variant="outline"
              disabled={events.status === 'loading'}
              onClick={reloadAudit}
              refreshing={events.status === 'loading'}
            >
              {events.status === 'loading'
                ? 'Đang tải…'
                : scope.type === 'tenant'
                  ? 'Tải lại danh sách'
                  : 'Tải lại nhật ký'}
            </ReloadButton>
          }
        >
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
                caption={scope.type === 'admin' ? 'Nhật ký hoạt động' : 'Lịch sử hoạt động'}
                rows={page.items}
                rowKey={(row) => row.auditEventId}
                columns={[
                  { header: 'Thời điểm', cell: (row) => formatDateTime(row.occurredAt) ?? '—' },
                  {
                    header: 'Hành động',
                    cell: (row) => (
                      <div>
                        <p className="font-semibold text-fg">
                          {ACTION_LABELS[row.action] ?? row.action}
                        </p>
                        <p className="text-caption text-fg-secondary">
                          {CATEGORY_LABELS[row.category] ?? row.category} ·{' '}
                          {RESOURCE_LABELS[row.resourceType] ?? row.resourceType}
                          {scope.type === 'admin' && row.ipAddress ? ` · IP ${row.ipAddress}` : ''}
                        </p>
                      </div>
                    ),
                  },
                  {
                    header: 'Người thực hiện',
                    hideOnMobile: true,
                    cell: (row) => (
                      <span className="break-all text-caption">{actorLabel(row)}</span>
                    ),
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
                    header: 'Thao tác',
                    cell: (row) => (
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(row)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg shadow-2xs hover:border-primary hover:text-primary hover:bg-subtle/60 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <Icon name="compass" className="h-3.5 w-3.5 text-primary" />
                        <span>Xem chi tiết</span>
                      </button>
                    ),
                  },
                ]}
              />
              <Pagination
                page={page.page}
                totalPages={Math.ceil(page.total / Math.max(page.size, 1))}
                totalCount={page.total}
                displayedCount={scope.type === 'admin' ? page.items.length : undefined}
                disabled={events.status === 'loading'}
                onPageChange={(next) =>
                  setFilter((current) => (current ? { ...current, page: next } : current))
                }
              />
            </>
          )}
        </Panel>
      </div>
      {canExport && filter ? (
        <Panel
          title={scope.type === 'tenant' ? 'Xuất lịch sử hoạt động (CSV)' : 'Xuất nhật ký (CSV)'}
          description="Xuất các hoạt động khớp bộ lọc, tối đa 5.000 dòng mỗi tệp."
        >
          <ExportRequests
            scope={scope}
            kind="audit"
            label="Yêu cầu xuất CSV"
            queue={(signal) =>
              insightsApi.queueAuditExport(
                scope,
                {
                  ...filter,
                  search: searchQuery.trim() || null,
                },
                signal,
              )
            }
          />
        </Panel>
      ) : null}
      {events.status === 'error' && events.data ? (
        <Alert tone="danger">{insightsErrorMessage(events.error)}</Alert>
      ) : null}

      <AuditDetailModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        actorLabel={actorLabel}
        categoryLabels={CATEGORY_LABELS}
        resultLabels={RESULT_LABELS}
        resultTones={RESULT_TONE}
        actionLabels={ACTION_LABELS}
        actorLabels={ACTOR_LABELS}
        resourceLabels={RESOURCE_LABELS}
      />
    </div>
  );
}

function buildFilter(draft: AuditDraft): {
  filter: AuditFilter | null;
  errors: Partial<Record<keyof AuditDraft, string>>;
} {
  const errors: Partial<Record<keyof AuditDraft, string>> = {};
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
      search: null,
      page: 1,
      size: PAGE_SIZE,
    },
  };
}
