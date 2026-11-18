import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  DataTable,
  EmptyBlock,
  Icon,
  LoadingBlock,
  Pagination,
  StatusBadge,
} from '@/shared/ui';
import {
  ClearFiltersButton,
  FilterTabs,
  ListPanel,
  ListToolbar,
  SearchInput,
} from '@/shared/ui/ListToolbar';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDate } from '@/shared/utils/formatMoney';
import {
  platformApi,
  platformErrorMessage,
  subscriptionStatus,
  tenantStatus,
  type TenantSummary,
} from '@/features/platform';
import { aiApi } from '../api/aiAdminApi';
import { aiError, type AiModelUsage } from '../model/contracts';

const number = (n: number | null) => (n === null ? 'Chưa có số liệu' : n.toLocaleString('vi-VN'));

type StatsTab = 'tenants' | 'models';

export function AiStatisticsContent() {
  const [tab, setTab] = useState<StatsTab>('tenants');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const stats = useAsyncResource(aiApi.statistics);

  const tenantLoader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
  );
  const tenants = useAsyncResource(tenantLoader);

  const models = stats.data?.models ?? [];
  const totalRequests = models.reduce((acc, m) => acc + m.requests, 0);
  const totalSucceeded = models.reduce((acc, m) => acc + m.succeeded, 0);
  const totalFailed = models.reduce((acc, m) => acc + m.failed, 0);
  const successRate =
    totalRequests > 0 ? `${((totalSucceeded / totalRequests) * 100).toFixed(1)}%` : '—';

  const filteredTenants = useMemo(() => {
    if (!tenants.data?.items) return [];
    if (!search.trim()) return tenants.data.items;
    const q = search.trim().toLowerCase();
    return tenants.data.items.filter(
      (item) =>
        item.legalName.toLowerCase().includes(q) || item.tenantCode.toLowerCase().includes(q),
    );
  }, [tenants.data, search]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ResourceStatus {...stats} errorMessage={aiError} />
      <ResourceStatus {...tenants} errorMessage={platformErrorMessage} />

      {/* Summary KPI metric cards */}
      {stats.data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <p className="text-caption font-medium text-fg-secondary">Tổng yêu cầu AI</p>
            <p className="mt-1 text-h3 font-bold tabular-nums text-fg">
              {totalRequests.toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <p className="text-caption font-medium text-fg-secondary">Xử lý thành công</p>
            <p className="mt-1 text-h3 font-bold tabular-nums text-success">
              {totalSucceeded.toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <p className="text-caption font-medium text-fg-secondary">Yêu cầu gặp lỗi</p>
            <p className="mt-1 text-h3 font-bold tabular-nums text-danger">
              {totalFailed.toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3.5 shadow-xs">
            <p className="text-caption font-medium text-fg-secondary">Tỷ lệ thành công</p>
            <p className="mt-1 text-h3 font-bold tabular-nums text-primary">{successRate}</p>
          </div>
        </div>
      ) : null}

      {/* ListPanel with internal scrolling that never overflows viewport */}
      <ListPanel label="Thống kê sử dụng AI">
        <FilterTabs
          label="Phân loại thống kê"
          value={tab}
          options={[
            ['tenants', 'Sử dụng theo hiệp hội'],
            ['models', 'Sử dụng theo mô hình'],
          ]}
          onChange={(v) => setTab(v as StatsTab)}
        />

        {tab === 'tenants' ? (
          <>
            <ListToolbar>
              <SearchInput
                label="Tìm hiệp hội"
                placeholder="Tìm theo tên hoặc mã hiệp hội..."
                value={search}
                onChange={(val) => {
                  setSearch(val);
                }}
              />
              {search.trim() ? <ClearFiltersButton onClick={() => setSearch('')} /> : null}
              {tenants.data ? (
                <div className="ml-auto text-caption text-fg-muted">
                  <strong className="font-semibold text-fg">
                    {tenants.data.totalCount.toLocaleString('vi-VN')}
                  </strong>{' '}
                  hiệp hội
                </div>
              ) : null}
            </ListToolbar>

            {!tenants.data && tenants.status === 'loading' ? (
              <div className="p-8">
                <LoadingBlock />
              </div>
            ) : filteredTenants.length === 0 ? (
              <div className="p-8">
                <EmptyBlock
                  icon="association"
                  title="Không tìm thấy hiệp hội"
                  description="Không có hiệp hội nào khớp với từ khóa tìm kiếm."
                />
              </div>
            ) : (
              <>
                <DataTable<TenantSummary>
                  caption="Sử dụng theo hiệp hội"
                  rows={filteredTenants}
                  rowKey={(r) => r.tenantId}
                  rowHref={(r) => `/admin/ai/statistics/${r.tenantId}`}
                  columns={[
                    {
                      header: 'Hiệp hội',
                      cell: (r) => (
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-xs font-bold text-primary"
                          >
                            {r.legalName.charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <Link
                              className="line-clamp-1 font-semibold text-fg hover:text-primary"
                              to={`/admin/ai/statistics/${r.tenantId}`}
                            >
                              {r.legalName}
                            </Link>
                            <span className="font-mono text-xs text-fg-muted">{r.tenantCode}</span>
                          </div>
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (r) => <StatusBadge {...tenantStatus(r.status)} />,
                    },
                    {
                      header: 'Gói hiện tại',
                      cell: (r) =>
                        r.currentSubscription ? (
                          <div>
                            <div className="font-medium text-fg">
                              {subscriptionStatus(r.currentSubscription.status).label}
                            </div>
                            <div className="text-caption text-fg-muted">
                              Đến {formatDate(r.currentSubscription.endsAt) ?? '—'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-fg-muted">Chưa có gói</span>
                        ),
                    },
                    {
                      header: '',
                      align: 'right',
                      cell: (r) => (
                        <Link
                          className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                          aria-label={`Xem chi tiết lượt dùng AI của ${r.legalName}`}
                          to={`/admin/ai/statistics/${r.tenantId}`}
                        >
                          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                        </Link>
                      ),
                    },
                  ]}
                />
                {tenants.data ? (
                  <div className="border-t border-border">
                    <Pagination
                      page={page}
                      totalPages={Math.ceil(tenants.data.totalCount / 20)}
                      totalCount={tenants.data.totalCount}
                      onPageChange={setPage}
                    />
                  </div>
                ) : null}
              </>
            )}
          </>
        ) : (
          <>
            <ListToolbar>
              <div className="text-caption text-fg-secondary">
                Thống kê lưu lượng và tỷ lệ thực thi của{' '}
                <strong className="font-semibold text-fg">{models.length} mô hình AI</strong> tích
                hợp
              </div>
            </ListToolbar>
            {!stats.data && stats.status === 'loading' ? (
              <div className="p-8">
                <LoadingBlock />
              </div>
            ) : models.length === 0 ? (
              <div className="p-8">
                <EmptyBlock
                  icon="ai"
                  title="Chưa có dữ liệu mô hình"
                  description="Chưa ghi nhận lượt gọi nào tới các mô hình AI."
                />
              </div>
            ) : (
              <DataTable<AiModelUsage>
                caption="Yêu cầu theo mô hình"
                rows={models}
                rowKey={(r) => `${r.providerCode}/${r.modelCode}`}
                columns={[
                  {
                    header: 'Mô hình',
                    cell: (r) => (
                      <div className="min-w-0">
                        <span className="font-semibold text-fg">{r.modelCode}</span>
                        <div className="text-caption font-mono text-fg-muted">{r.providerCode}</div>
                      </div>
                    ),
                  },
                  { header: 'Tổng yêu cầu', cell: (r) => number(r.requests) },
                  {
                    header: 'Thành công',
                    cell: (r) => (
                      <span className="font-medium text-success">{number(r.succeeded)}</span>
                    ),
                  },
                  {
                    header: 'Lỗi',
                    cell: (r) => (
                      <span className={r.failed > 0 ? 'font-medium text-danger' : 'text-fg-muted'}>
                        {number(r.failed)}
                      </span>
                    ),
                  },
                  {
                    header: 'Tỷ lệ thành công',
                    cell: (r) => {
                      const rate = r.requests > 0 ? (r.succeeded / r.requests) * 100 : 0;
                      return (
                        <span className="font-medium tabular-nums text-fg">
                          {r.requests > 0 ? `${rate.toFixed(1)}%` : '—'}
                        </span>
                      );
                    },
                  },
                ]}
              />
            )}
          </>
        )}
      </ListPanel>
    </div>
  );
}
