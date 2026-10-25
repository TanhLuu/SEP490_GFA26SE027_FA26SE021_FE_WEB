import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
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
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDate } from '@/shared/utils/formatMoney';
import { platformApi } from '../api/platformApi';
import { CreateTenantModal } from '../components/CreateTenantModal';
import type { TenantSummary } from '../model/contracts';
import { subscriptionStatus, TENANT_STATUSES, tenantStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { platformPaths } from '../platformPaths';
import '../styles/tenantInteractions.css';

const PAGE_SIZE = 20;

export function TenantsPage() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminTenants({ page, pageSize: PAGE_SIZE, status: status || undefined }, signal),
    [page, status],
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

  // Derived KPI metrics
  const stats = useMemo(() => {
    const items = tenants.data?.items ?? [];
    return {
      total: tenants.data?.totalCount ?? 0,
      active: items.filter((i) => i.status === 'ACTIVE').length,
      provisioning: items.filter((i) => i.status === 'PROVISIONING' || i.status === 'PENDING')
        .length,
      suspendedOrClosed: items.filter((i) => i.status === 'SUSPENDED' || i.status === 'CLOSED')
        .length,
    };
  }, [tenants.data]);

  return (
    <div className="sa-tenant-workspace">
      <ManagementWorkspace
        category=""
        icon="association"
        header={
          <div className="sa-tenant-list-heading">
            <PageHeader
              title="Quản lý Hiệp hội"
              description="Theo dõi trạng thái hoạt động, kỳ đăng ký và mở chi tiết để quản lý từng hiệp hội."
              actions={
                <Button
                  variant="primary"
                  className="sa-create-tenant-trigger"
                  onClick={() => setIsCreateOpen(true)}
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <Icon name="association" className="h-4 w-4" />
                    <span>Tạo hiệp hội mới</span>
                  </span>
                </Button>
              }
            />
          </div>
        }
        summary={
          <>
            <div className="sa-list-metrics grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-fg-secondary">Tổng theo trạng thái</p>
                <p className="mt-1 text-2xl font-bold text-fg">
                  {tenants.data ? stats.total : '—'}
                </p>
                <p className="mt-1 text-xs text-fg-muted">
                  Hiệp hội · toàn bộ các trang theo bộ lọc
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-emerald-600">Đang hoạt động</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">
                  {tenants.data ? stats.active : '—'}
                </p>
                <p className="mt-1 text-xs text-fg-muted">Trong trang danh sách hiện tại</p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-amber-600">Đang khởi tạo / Chờ</p>
                <p className="mt-1 text-2xl font-bold text-amber-600">
                  {tenants.data ? stats.provisioning : '—'}
                </p>
                <p className="mt-1 text-xs text-fg-muted">
                  Chờ thanh toán hoặc khởi tạo · trang hiện tại
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-rose-600">Tạm dừng / Đã đóng</p>
                <p className="mt-1 text-2xl font-bold text-rose-600">
                  {tenants.data ? stats.suspendedOrClosed : '—'}
                </p>
                <p className="mt-1 text-xs text-fg-muted">Trong trang danh sách hiện tại</p>
              </div>
            </div>
            <p className="sa-list-scope-note">
              Ba chỉ số trạng thái chỉ tính hiệp hội trong trang hiện tại, chưa áp dụng từ khóa tìm
              kiếm.
            </p>
          </>
        }
        dialogs={
          <>
            <CreateTenantModal
              open={isCreateOpen}
              onClose={() => setIsCreateOpen(false)}
              onSuccess={() => {
                tenants.reload();
              }}
            />
          </>
        }
      >
        <Panel flush>
          {/* Filter Toolbar */}
          <div className="sa-list-toolbar flex flex-col gap-4 border-b border-border p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-title font-semibold text-fg">Danh sách hiệp hội</h2>
              <span className="sa-list-count" aria-live="polite">
                Trang {page} · Hiển thị {tenants.data ? filteredItems.length : '—'} hiệp hội
              </span>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="w-full sm:max-w-md">
                <label
                  htmlFor="sa-tenant-search"
                  className="mb-1.5 block text-caption font-medium text-fg-secondary"
                >
                  Tìm trong trang hiện tại
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-fg-muted">
                    <Icon name="search" className="h-4 w-4" />
                  </span>
                  <input
                    id="sa-tenant-search"
                    type="text"
                    placeholder="Nhập tên hoặc mã hiệp hội…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-md border border-border-strong bg-surface py-2 pl-10 pr-3 text-body text-fg transition-colors hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/20"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="w-full sm:w-56">
                  <label
                    htmlFor="sa-tenant-status"
                    className="mb-1.5 block text-caption font-medium text-fg-secondary"
                  >
                    Trạng thái hiệp hội
                  </label>
                  <select
                    id="sa-tenant-status"
                    value={status}
                    onChange={(e) => {
                      setPage(1);
                      setStatus(e.target.value);
                    }}
                    className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-fg transition-colors hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/20"
                  >
                    <option value="">Tất cả trạng thái</option>
                    {TENANT_STATUSES.map((val) => (
                      <option key={val} value={val}>
                        {tenantStatus(val).label}
                      </option>
                    ))}
                  </select>
                </div>

                {(status || search) && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setStatus('');
                      setSearch('');
                      setPage(1);
                    }}
                  >
                    Xóa lọc
                  </Button>
                )}
              </div>
            </div>
            {(status || search) && (
              <div className="sa-list-active-filters" aria-label="Bộ lọc đang áp dụng">
                {search && <span className="sa-list-filter-chip">Trong trang: “{search}”</span>}
                {status && (
                  <span className="sa-list-filter-chip">
                    Trạng thái: {tenantStatus(status).label}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Content */}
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
                  ? 'Thử thay đổi từ khóa tìm kiếm hoặc bỏ lọc trạng thái để xem danh sách.'
                  : 'Bắt đầu bằng cách tạo hiệp hội mới và cấp tài khoản quản trị ban đầu.'
              }
              action={
                !status && !search ? (
                  <Button
                    variant="primary"
                    className="sa-create-tenant-trigger"
                    onClick={() => setIsCreateOpen(true)}
                  >
                    <span className="flex items-center gap-1.5">
                      <Icon name="association" className="h-4 w-4" />
                      <span>Tạo hiệp hội đầu tiên</span>
                    </span>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <DataTable<TenantSummary>
                caption="Danh sách Hiệp hội"
                rows={filteredItems}
                rowKey={(row) => row.tenantId}
                columns={[
                  {
                    header: 'Hiệp hội',
                    cell: (row) => (
                      <div className="flex items-center gap-3 py-1">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold">
                          {row.legalName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={platformPaths.tenant(row.tenantId)}
                            className="font-semibold text-fg hover:text-primary hover:underline line-clamp-1"
                            title={row.legalName}
                          >
                            {row.legalName}
                          </Link>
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
                          <StatusBadge {...subscriptionStatus(row.currentSubscription.status)} />
                          <span className="text-xs text-fg-secondary">
                            {formatDate(row.currentSubscription.startsAt)} –{' '}
                            {formatDate(row.currentSubscription.endsAt)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-fg-muted italic">Chưa có kỳ hiệu lực</span>
                      ),
                  },
                  {
                    header: 'Ngày tạo',
                    hideOnMobile: true,
                    cell: (row) => (
                      <span className="text-sm text-fg-secondary">{formatDate(row.createdAt)}</span>
                    ),
                  },
                  {
                    header: 'Thao tác',
                    align: 'right',
                    cell: (row) => (
                      <Link
                        to={platformPaths.tenant(row.tenantId)}
                        title={`Xem chi tiết hiệp hội ${row.legalName}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                      >
                        <span>Chi tiết</span>
                        <Icon name="arrowRight" className="h-3.5 w-3.5" />
                      </Link>
                    ),
                  },
                ]}
              />
              <div className="border-t border-border px-4 py-3">
                <Pagination
                  page={tenants.data.page}
                  totalPages={tenants.data.totalPages}
                  totalCount={tenants.data.totalCount}
                  disabled={tenants.status === 'loading'}
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </Panel>
      </ManagementWorkspace>
    </div>
  );
}
