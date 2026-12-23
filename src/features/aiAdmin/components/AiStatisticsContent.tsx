import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { DataTable, EmptyBlock, LoadingBlock, Pagination, StatusBadge } from '@/shared/ui';
import { ClearFiltersButton, ListPanel, ListToolbar, SearchInput } from '@/shared/ui/ListToolbar';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { tenantStatus } from '@/features/platform';
import { aiApi } from '../api/aiAdminApi';
import { aiError, type AiTenantUsageRow } from '../model/contracts';

const count = (n: number) => n.toLocaleString('vi-VN');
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

/**
 * This month's AI use of each association against its plan: member questions and member analyses.
 * Technical request counts (indexing, embeddings, retries) are not business usage and are not shown.
 */
export function AiStatisticsContent() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const term = useDebounce(search).trim();
  const usageLoader = useCallback(
    (signal: AbortSignal) =>
      aiApi.tenantUsage({ page, pageSize: PAGE_SIZE, search: term || undefined }, signal),
    [page, term],
  );
  // Rows stay on screen while another page or search loads.
  const usage = useAsyncResource(usageLoader, null, { keepPreviousData: true });

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {usage.error ? <ResourceStatus {...usage} errorMessage={aiError} /> : null}
      <ListPanel label="Sử dụng AI theo hiệp hội">
        <ListToolbar>
          <SearchInput
            label="Tìm hiệp hội"
            placeholder="Tìm theo tên hiệp hội..."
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
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="line-clamp-1 font-semibold text-fg">{r.legalName}</span>
                      {r.status !== 'ACTIVE' ? <StatusBadge {...tenantStatus(r.status)} /> : null}
                    </div>
                  ),
                },
                {
                  header: 'Câu hỏi của hội viên',
                  align: 'right',
                  cell: (r) =>
                    r.chatQuestionsUsed === null ? (
                      <span className="text-fg-muted">Chưa lấy được số liệu</span>
                    ) : (
                      <span className="tabular-nums">{count(r.chatQuestionsUsed)}</span>
                    ),
                },
                {
                  header: 'Phân tích hội viên (đã dùng / hạn mức)',
                  align: 'right',
                  cell: (r) => (
                    <span className="tabular-nums">
                      {count(r.analysesUsed)}
                      <span className="text-fg-muted">
                        {' / '}
                        {r.analysesLimit === null ? 'chưa đặt hạn mức' : count(r.analysesLimit)}
                      </span>
                    </span>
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
      </ListPanel>
    </div>
  );
}
