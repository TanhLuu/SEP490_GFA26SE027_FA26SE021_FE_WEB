import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import {
  DataTable,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  ReviewWait,
  StatusBadge,
} from '@/shared/ui';
import { FilterTabs, ListPanel } from '@/shared/ui/ListToolbar';
import { documentRequestStatus } from '@/shared/utils/documentRequest';
import {
  legalApi,
  legalBadge,
  legalDates,
  legalTitle,
  type LegalQueueItem,
  type LegalVerificationStatus,
  platformErrorMessage,
} from '@/features/platform';
import { platformPaths } from '../platformPaths';

type Filter = LegalVerificationStatus | 'OPEN' | 'ALL' | 'REVIEW_OVERDUE';

/** `/admin/association-verifications`: legal dossiers of every association. */
export function LegalVerificationQueuePage() {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const loader = useCallback(
    (signal: AbortSignal) =>
      legalApi.queue(
        filter === 'REVIEW_OVERDUE'
          ? { status: 'SUBMITTED', reviewOverdue: 'true', page, pageSize }
          : { status: filter, page, pageSize },
        signal,
      ),
    [filter, page, pageSize],
  );
  const queue = useAsyncResource(loader);
  const navigate = useNavigate();
  const caseUrl = (row: LegalQueueItem) =>
    `${platformPaths.tenant(row.tenantId)}?tab=legal&case=${encodeURIComponent(row.verificationId)}`;
  return (
    <ManagementWorkspace
      category="Hồ sơ pháp lý"
      icon="document"
      header={
        <PageHeader
          title="Hồ sơ pháp lý hiệp hội"
          description="Hồ sơ hiệp hội gửi duyệt trước khi chọn gói, các yêu cầu xác minh lại và giấy tờ hiệp hội tự bổ sung."
        />
      }
    >
      <ListPanel label="Hồ sơ pháp lý hiệp hội">
        <FilterTabs
          label="Trạng thái hồ sơ"
          value={filter}
          options={[
            ['ALL', 'Tất cả'],
            ['SUBMITTED', 'Chờ duyệt'],
            ['REVIEW_OVERDUE', 'Quá hạn duyệt'],
            ['OPEN', 'Đang mở'],
            ['NEED_MORE_INFO', 'Cần bổ sung'],
            ['APPROVED', 'Đã duyệt'],
            ['REJECTED', 'Bị từ chối'],
          ]}
          onChange={(value) => {
            setFilter(value as Filter);
            setPage(1);
          }}
        />
        {queue.status === 'error' && !queue.data ? (
          <ErrorBlock
            error={queue.error}
            message={platformErrorMessage(queue.error)}
            onRetry={queue.reload}
          />
        ) : !queue.data ? (
          <LoadingBlock rows={3} />
        ) : queue.data.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-fg-secondary">Không có hồ sơ nào.</p>
        ) : (
          <DataTable<LegalQueueItem>
            caption="Hồ sơ pháp lý hiệp hội"
            key={queue.data.page}
            rows={queue.data.items}
            rowKey={(row) => row.verificationId}
            onRowClick={(row) => navigate(caseUrl(row))}
            columns={[
              {
                header: 'Hiệp hội',
                cell: (row) => (
                  <Link className="font-medium text-primary hover:underline" to={caseUrl(row)}>
                    {row.tenantName}
                  </Link>
                ),
              },
              {
                header: 'Loại',
                hideOnMobile: true,
                cell: (row) => legalTitle(row.kind, row.selfSubmitted),
              },
              { header: 'Trạng thái', cell: (row) => <StatusBadge {...legalBadge(row)} /> },
              {
                header: 'Thời hạn',
                hideOnMobile: true,
                cell: (row) => {
                  // An overdue mandatory request stays open on purpose: the association is suspended until it sends
                  // the documents and the platform approves them.
                  const dates = documentRequestStatus(legalDates(row));
                  return (
                    <>
                      <span className={dates?.late ? 'font-semibold text-danger' : undefined}>
                        {dates?.text ?? '—'}
                      </span>
                      {row.status === 'SUBMITTED' ? (
                        <ReviewWait submittedAt={row.submittedAt} />
                      ) : null}
                    </>
                  );
                },
              },
              {
                header: 'Tệp',
                hideOnMobile: true,
                align: 'right',
                cell: (row) => row.documentCount,
              },
            ]}
          />
        )}
        {queue.data ? (
          <div className="shrink-0 border-t border-border">
            <Pagination
              page={queue.data.page}
              totalPages={queue.data.totalPages}
              totalCount={queue.data.totalCount}
              disabled={queue.status === 'loading'}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        ) : null}
      </ListPanel>
    </ManagementWorkspace>
  );
}
