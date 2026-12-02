import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
  StatusBadge,
} from '@/shared/ui';
import { formatDate } from '@/shared/utils/formatMoney';
import { FilterTabs, ListPanel, ListToolbar, SearchInput } from '@/shared/ui/ListToolbar';
import {
  platformApi,
  subscriptionStatus,
  TENANT_STATUSES,
  tenantStatus,
  platformErrorMessage,
} from '@/features/platform';
import { CreateTenantModal } from '../components/CreateTenantModal';
import { TenantChangeQueue } from '../components/TenantChangeReview';
import type { TenantSummary } from '@/features/platform';
import { platformPaths } from '../platformPaths';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

// Tabs for the states an operator works with. Closed associations stay reachable under "Tất cả";
// PROVISIONING is a transient step and CLOSING is no longer produced by the platform.
const HIDDEN_FILTERS: readonly string[] = ['PROVISIONING', 'CLOSING', 'CLOSED'];
const FILTER_STATUSES = TENANT_STATUSES.filter((value) => !HIDDEN_FILTERS.includes(value));

export function TenantsPage() {
  useBodyClass('sa-tenant-workspace-open');
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(() => {
    const requested = searchParams.get('status') ?? '';
    return (FILTER_STATUSES as readonly string[]).includes(requested) ? requested : '';
  });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminTenants({ page, pageSize, status: status || undefined }, signal),
    [page, pageSize, status],
  );
  const tenants = useAsyncResource(loader);

  const filteredItems = useMemo(() => {
    if (!tenants.data?.items) return [];
    if (!search.trim()) return tenants.data.items;
    const q = search.trim().toLowerCase();
    return tenants.data.items.filter(
      (item) =>
        item.legalName.toLowerCase().includes(q) || item.tenantCode.toLowerCase().includes(q),
    );
  }, [tenants.data, search]);

  const statusOptions = [
    ['', 'Tất cả'],
    ...FILTER_STATUSES.map((value) => [value, tenantStatus(value).label] as const),
  ] as const;

  return (
    <ManagementWorkspace
      className="sa-tenant-workspace"
      category="Vận hành hiệp hội"
      icon="association"
      header={
        <PageHeader
          title="Hiệp hội"
          meta={
            tenants.data ? (
              <span className="rounded-full bg-primary-subtle px-2 text-xs leading-[18px] font-semibold text-primary">
                {tenants.data.totalCount.toLocaleString('vi-VN')}
              </span>
            ) : null
          }
          description="Trạng thái hoạt động và kỳ đăng ký của từng hiệp hội."
        />
      }
      summary={<TenantChangeQueue />}
      dialogs={
        <CreateTenantModal
          open={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onSuccess={() => {
            tenants.reload();
          }}
        />
      }
    >
      <ListPanel label="Danh sách hiệp hội">
        <FilterTabs
          label="Trạng thái hiệp hội"
          options={statusOptions}
          value={status}
          onChange={(value) => {
            setPage(1);
            setStatus(value);
          }}
        />
        <ListToolbar>
          <SearchInput
            label="Tìm hiệp hội trong trang này"
            placeholder="Tên hoặc mã hiệp hội"
            value={search}
            onChange={setSearch}
          />
          {/* The page action sits with the list it adds to. */}
          <div className="ml-auto">
            <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
              <Icon name="plus" className="h-4 w-4" />
              Tạo hiệp hội
            </Button>
          </div>
        </ListToolbar>

        {tenants.status === 'error' && !tenants.data ? (
          <ErrorBlock
            error={tenants.error}
            message={platformErrorMessage(tenants.error)}
            onRetry={tenants.reload}
          />
        ) : !tenants.data ? (
          <LoadingBlock />
        ) : filteredItems.length === 0 ? (
          <EmptyBlock
            icon="association"
            title={status || search ? 'Không tìm thấy hiệp hội phù hợp' : 'Chưa có hiệp hội nào'}
            description={
              status || search
                ? 'Thử đổi từ khóa hoặc chọn trạng thái khác.'
                : 'Tạo hiệp hội mới và cấp tài khoản quản trị ban đầu.'
            }
            action={
              !status && !search ? (
                <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
                  <Icon name="plus" className="h-4 w-4" />
                  Tạo hiệp hội đầu tiên
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable<TenantSummary>
              caption="Danh sách hiệp hội"
              rows={filteredItems}
              rowKey={(row) => row.tenantId}
              rowHref={(row) => platformPaths.tenant(row.tenantId)}
              columns={[
                {
                  header: 'Hiệp hội',
                  cell: (row) => (
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-[13px] font-bold text-primary"
                      >
                        {row.legalName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={platformPaths.tenant(row.tenantId)}
                          className="line-clamp-1 font-semibold text-fg hover:text-primary"
                        >
                          {row.legalName}
                        </Link>
                        <span className="font-mono text-xs text-fg-secondary">
                          {row.tenantCode}
                        </span>
                      </div>
                    </div>
                  ),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...tenantStatus(row.status)} />,
                },
                {
                  header: 'Kỳ đăng ký hiện tại',
                  hideOnMobile: true,
                  cell: (row) =>
                    row.currentSubscription ? (
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge
                          {...subscriptionStatus(
                            row.currentSubscription.status,
                            !!row.currentSubscription.billingInvoiceId,
                            'INITIAL',
                          )}
                        />
                        <span className="text-xs text-fg-secondary tabular-nums">
                          {formatDate(row.currentSubscription.startsAt)} –{' '}
                          {formatDate(row.currentSubscription.endsAt)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-sm text-fg-muted">Chưa có kỳ hiệu lực</span>
                    ),
                },
                {
                  header: 'Ngày tạo',
                  hideOnMobile: true,
                  cell: (row) => (
                    <span className="text-sm text-fg-secondary tabular-nums">
                      {formatDate(row.createdAt)}
                    </span>
                  ),
                },
                {
                  header: 'Thao tác',
                  align: 'right',
                  cell: (row) => (
                    <Link
                      to={platformPaths.tenant(row.tenantId)}
                      aria-label={`Xem chi tiết ${row.legalName}`}
                      title="Xem chi tiết"
                      className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                    >
                      <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                    </Link>
                  ),
                },
              ]}
            />
            <div className="border-t border-border">
              <Pagination
                page={tenants.data.page}
                totalPages={tenants.data.totalPages}
                totalCount={tenants.data.totalCount}
                disabled={tenants.status === 'loading'}
                onPageChange={setPage}
                pageSize={pageSize}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          </>
        )}
      </ListPanel>
    </ManagementWorkspace>
  );
}
