import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { DataTable, EmptyBlock, LoadingBlock, Pagination, StatusBadge } from '@/shared/ui';
import {
  ClearFiltersButton,
  FilterTabs,
  ListPanel,
  ListToolbar,
  SearchInput,
} from '@/shared/ui/ListToolbar';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { tenantStatus } from '@/features/platform';
import { aiApi } from '../api/aiAdminApi';
import { aiError, type AiModelUsage, type AiTenantUsageRow } from '../model/contracts';

const number = (n: number | null) => (n === null ? 'Chưa có số liệu' : n.toLocaleString('vi-VN'));
const count = (n: number | null) => (n === null ? '—' : n.toLocaleString('vi-VN'));
/** "11/2026": the Vietnam calendar month that starts at this instant. */
const monthLabel = (start: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(new Date(start));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('month')}/${part('year')}`;
};
const PAGE_SIZE = 20;

type StatsTab = 'tenants' | 'models';

export function AiStatisticsContent() {
  const [tab, setTab] = useState<StatsTab>('tenants');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const term = useDebounce(search).trim();

  const stats = useAsyncResource(aiApi.statistics);

  const usageLoader = useCallback(
    (signal: AbortSignal) =>
      aiApi.tenantUsage({ page, pageSize: PAGE_SIZE, search: term || undefined }, signal),
    [page, term],
  );
  const usage = useAsyncResource(usageLoader);

  const models = stats.data?.models ?? [];
  const totalRequests = models.reduce((acc, m) => acc + m.requests, 0);
  const totalSucceeded = models.reduce((acc, m) => acc + m.succeeded, 0);
  const totalFailed = models.reduce((acc, m) => acc + m.failed, 0);
  const successRate =
    totalRequests > 0 ? `${((totalSucceeded / totalRequests) * 100).toFixed(1)}%` : '—';

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ResourceStatus {...stats} errorMessage={aiError} />
      <ResourceStatus {...usage} errorMessage={aiError} />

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
                maxLength={255}
                value={search}
                onChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
              />
              {search.trim() ? (
                <ClearFiltersButton
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                />
              ) : null}
              {usage.data ? (
                <div className="ml-auto text-caption text-fg-muted">
                  Tháng {monthLabel(usage.data.periodStart)} ·{' '}
                  <strong className="font-semibold text-fg">
                    {usage.data.totalCount.toLocaleString('vi-VN')}
                  </strong>{' '}
                  hiệp hội
                </div>
              ) : null}
            </ListToolbar>

            {!usage.data && usage.status === 'loading' ? (
              <div className="p-8">
                <LoadingBlock />
              </div>
            ) : usage.data && usage.data.items.length === 0 ? (
              <div className="p-8">
                <EmptyBlock
                  icon="association"
                  title="Không tìm thấy hiệp hội"
                  description={
                    term
                      ? 'Không có hiệp hội nào khớp với từ khóa tìm kiếm.'
                      : 'Chưa có hiệp hội nào trên nền tảng.'
                  }
                />
              </div>
            ) : usage.data ? (
              <>
                <DataTable<AiTenantUsageRow>
                  caption="Sử dụng AI theo hiệp hội trong tháng"
                  rows={usage.data.items}
                  rowKey={(r) => r.tenantId}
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
                            <div className="line-clamp-1 font-semibold text-fg">{r.legalName}</div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-fg-muted">
                                {r.tenantCode}
                              </span>
                              {r.status !== 'ACTIVE' ? (
                                <StatusBadge {...tenantStatus(r.status)} />
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ),
                    },
                    {
                      header: 'Câu hỏi của hội viên',
                      align: 'right',
                      cell: (r) => count(r.chatQuestionsUsed),
                    },
                    {
                      header: 'Phân tích hội viên',
                      align: 'right',
                      cell: (r) => (
                        <span className="tabular-nums">
                          {count(r.analysesUsed)}
                          <span className="text-fg-muted">
                            {' / '}
                            {r.analysesLimit === null ? 'chưa cấu hình' : count(r.analysesLimit)}
                          </span>
                        </span>
                      ),
                    },
                    {
                      header: 'Yêu cầu AI',
                      align: 'right',
                      cell: (r) => count(r.succeeded + r.failed),
                    },
                    {
                      header: 'Lỗi',
                      align: 'right',
                      cell: (r) =>
                        r.failed > 0 ? (
                          <span className="font-medium tabular-nums text-danger">
                            {count(r.failed)} (
                            {((r.failed / (r.succeeded + r.failed)) * 100).toFixed(1)}%)
                          </span>
                        ) : (
                          <span className="text-fg-muted">0</span>
                        ),
                    },
                  ]}
                />
                <div className="border-t border-border">
                  <Pagination
                    page={page}
                    totalPages={usage.data.totalPages}
                    totalCount={usage.data.totalCount}
                    onPageChange={setPage}
                  />
                </div>
              </>
            ) : null}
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
