import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/core/auth';
import { usePlatformAuthority } from '@/features/accessControl';
import { EntityName } from '@/features/directory';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Pagination,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ListPanel, RowIconButton } from '@/shared/ui/ListToolbar';
import {
  readAuditActorNames,
  readTenantAuditActorNames,
  type AuditActorName,
  type AuditActorCache,
} from '../api/auditActorsApi';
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
import { ExportedFiles } from './InsightsUi';
import { useExportRequests } from '../model/useExportRequests';
import {
  ACTOR_LABELS,
  CATEGORY_LABELS,
  RESULT_LABELS,
  RESULT_TONE,
  actionLabel,
  resourceLabel,
} from '../model/auditLabels';

const PAGE_SIZE = 20;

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
  // Super Admin reads names from IAM directly; an association reads them through Insights, which names its members and
  // businesses but reports any platform administrator only as "Quản trị nền tảng".
  const canReadActorNames =
    authStatus === 'authenticated' &&
    (tenantKey !== null ||
      (scope.type === 'admin' &&
        authority?.scopeType === 'PLATFORM' &&
        authority.permissions.includes('iam.accounts.read')));
  // The cache dies with this actor/scope/authorization; never reuse names across sign-ins.
  const actorCache = useMemo(
    () => ({
      identity: [account?.id, authStatus, tenantKey, canReadActorNames],
      values: new Map() as AuditActorCache,
    }),
    [account?.id, authStatus, tenantKey, canReadActorNames],
  );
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
      !canReadActorNames
        ? Promise.resolve<Record<string, AuditActorName>>({})
        : tenantKey
          ? readTenantAuditActorNames(tenantKey, actorKey ? actorKey.split(',') : [], signal)
          : readAuditActorNames(actorKey ? actorKey.split(',') : [], signal, actorCache.values),
    [canReadActorNames, tenantKey, actorKey, actorCache],
  );
  const actorNames = useAsyncResource(nameLoader);
  const exports = useExportRequests((signal) =>
    filter
      ? insightsApi.queueAuditExport(
          scope,
          { ...filter, search: searchQuery.trim() || null },
          signal,
        )
      : Promise.reject(new Error('Chọn khoảng ngày hợp lệ trước khi xuất.')),
  );

  function actorLabel(row: AuditEvent) {
    if (row.actorType !== 'ACCOUNT') return ACTOR_LABELS[row.actorType] ?? row.actorType;
    if (!row.actorId) return 'Không ghi nhận người thực hiện';
    if (row.actorId === account?.id && account.displayName.trim()) return account.displayName;
    // Never show previously loaded admin names after authority has changed.
    if (!canReadActorNames) return 'Chưa lấy được tên tài khoản';
    const resolved = actorNames.data?.[row.actorId] ?? actorNames.data?.[row.actorId.toLowerCase()];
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
    const built = buildFilter(newDraft, filter?.size);
    if (built.filter) setFilter({ ...built.filter, search: searchQuery.trim() || null });
  }

  const page = events.data;
  const sync = scope.type === 'admin' ? page?.synchronization : undefined;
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
    <div className="flex flex-col gap-4">
      <ListPanel label="Hoạt động đã ghi nhận">
        <FilterBar
          draft={draft}
          onApplyFilter={handleApplyFilter}
          onReload={reloadAudit}
          isLoading={events.status === 'loading'}
          totalCount={page?.total}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          actions={
            <>
              {sync?.status === 'UPDATED' ? (
                <span
                  role="status"
                  className="text-[12.5px] whitespace-nowrap text-fg-muted"
                  title="Hoạt động quản lý hiệp hội được đồng bộ định kỳ; hoạt động từ các dịch vụ khác có thể hiển thị chậm hơn."
                >
                  Đồng bộ {formatDateTime(sync.lastSynchronizedAt) ?? '—'}
                </span>
              ) : null}
              <ExportedFiles scope={scope} latest={exports.latest} />
              {canExport && filter ? (
                <Button
                  variant="outline"
                  loading={exports.pending}
                  title="Xuất mọi hoạt động khớp bộ lọc ra tệp Excel."
                  onClick={() => void exports.submit()}
                >
                  <Icon name="upload" className="h-4 w-4" />
                  Xuất Excel
                </Button>
              ) : null}
            </>
          }
        />
        {exports.error ? (
          <div className="border-b border-border px-4 py-2.5">
            <Alert tone="danger">{exports.error}</Alert>
          </div>
        ) : null}
        {sync && sync.status !== 'UPDATED' ? (
          <div className="border-b border-border px-4 py-2.5" role="status">
            <Alert tone="warning">
              {sync.status === 'UNAVAILABLE'
                ? 'Chưa cập nhật được hoạt động quản lý hiệp hội. Bạn vẫn có thể xem nhật ký đã ghi nhận và thử tải lại sau.'
                : 'Nhật ký quản lý hiệp hội chưa được cập nhật trực tiếp. Danh sách hiện chỉ gồm hoạt động đã ghi nhận.'}
            </Alert>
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
              caption="Nhật ký hoạt động"
              rows={page.items}
              rowKey={(row) => row.auditEventId}
              onRowClick={(row) => setSelectedEvent(row)}
              columns={[
                { header: 'Thời điểm', cell: (row) => formatDateTime(row.occurredAt) ?? '—' },
                {
                  header: 'Hành động',
                  cell: (row) => (
                    <div>
                      <p className="font-semibold text-fg">{actionLabel(row.action)}</p>
                      <p className="text-caption text-fg-secondary">
                        {CATEGORY_LABELS[row.category] ?? row.category} ·{' '}
                        {resourceLabel(row.resourceType)}
                        {scope.type === 'admin' && row.ipAddress ? ` · IP ${row.ipAddress}` : ''}
                      </p>
                    </div>
                  ),
                },
                ...(scope.type === 'admin'
                  ? [
                      {
                        header: 'Hiệp hội',
                        hideOnMobile: true,
                        cell: (row: AuditEvent) => (
                          <span className="text-caption">
                            <AuditAssociation tenantId={row.tenantId} />
                          </span>
                        ),
                      },
                    ]
                  : []),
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
                  header: 'Thao tác',
                  align: 'right',
                  cell: (row) => (
                    <RowIconButton
                      icon="chevronRight"
                      label={`Xem chi tiết: ${actionLabel(row.action)}`}
                      onClick={() => setSelectedEvent(row)}
                    />
                  ),
                },
              ]}
            />
            <div className="border-t border-border">
              <Pagination
                page={page.page}
                totalPages={Math.ceil(page.total / Math.max(page.size, 1))}
                totalCount={page.total}
                disabled={events.status === 'loading'}
                onPageChange={(next) =>
                  setFilter((current) => (current ? { ...current, page: next } : current))
                }
                pageSize={filter?.size ?? PAGE_SIZE}
                onPageSizeChange={(size) =>
                  setFilter((current) => (current ? { ...current, size, page: 1 } : current))
                }
              />
            </div>
          </>
        )}
      </ListPanel>
      {events.status === 'error' && events.data ? (
        <Alert tone="danger">{insightsErrorMessage(events.error)}</Alert>
      ) : null}

      <AuditDetailModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        actorLabel={actorLabel}
        association={
          scope.type === 'admin' && selectedEvent ? (
            <AuditAssociation tenantId={selectedEvent.tenantId} />
          ) : null
        }
      />
    </div>
  );
}

/** The association an event belongs to, for the platform-wide log. */
function AuditAssociation({ tenantId }: { tenantId: string | null }) {
  return tenantId ? <EntityName kind="tenant" id={tenantId} /> : <>Toàn hệ thống</>;
}

function buildFilter(
  draft: AuditDraft,
  size = PAGE_SIZE,
): {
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
      size,
    },
  };
}
