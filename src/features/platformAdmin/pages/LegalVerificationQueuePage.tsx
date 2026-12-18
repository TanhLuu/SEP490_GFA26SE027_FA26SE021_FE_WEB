import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { DataTable, ErrorBlock, LoadingBlock, PageHeader, StatusBadge } from '@/shared/ui';
import { FilterTabs, ListPanel } from '@/shared/ui/ListToolbar';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  legalApi,
  legalKind,
  legalStatus,
  type LegalQueueItem,
  type LegalVerificationStatus,
  platformErrorMessage,
} from '@/features/platform';
import { platformPaths } from '../platformPaths';

type Filter = LegalVerificationStatus | 'OPEN' | 'ALL';

/**
 * The queue endpoint filters one group at a time (no status means "waiting for review"), so "all"
 * joins the open, decided and cancelled groups, most recently updated first.
 */
const ALL_GROUPS = ['OPEN', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
function loadQueue(filter: Filter, signal: AbortSignal) {
  if (filter !== 'ALL') return legalApi.queue(filter, signal);
  return Promise.all(ALL_GROUPS.map((group) => legalApi.queue(group, signal))).then((groups) =>
    groups.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );
}

/** `/admin/association-verifications`: legal dossiers of every association. */
export function LegalVerificationQueuePage() {
  const [filter, setFilter] = useState<Filter>('ALL');
  const loader = useCallback((signal: AbortSignal) => loadQueue(filter, signal), [filter]);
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
          description="Hồ sơ hiệp hội gửi duyệt trước khi chọn gói, và các yêu cầu xác minh lại."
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
            ['OPEN', 'Đang mở'],
            ['NEED_MORE_INFO', 'Cần bổ sung'],
            ['APPROVED', 'Đã duyệt'],
            ['REJECTED', 'Bị từ chối'],
          ]}
          onChange={(value) => setFilter(value as Filter)}
        />
        {queue.status === 'error' && !queue.data ? (
          <ErrorBlock
            error={queue.error}
            message={platformErrorMessage(queue.error)}
            onRetry={queue.reload}
          />
        ) : !queue.data ? (
          <LoadingBlock rows={3} />
        ) : queue.data.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-fg-secondary">Không có hồ sơ nào.</p>
        ) : (
          <DataTable<LegalQueueItem>
            caption="Hồ sơ pháp lý hiệp hội"
            rows={queue.data}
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
              { header: 'Loại', hideOnMobile: true, cell: (row) => legalKind[row.kind] },
              { header: 'Trạng thái', cell: (row) => <StatusBadge {...legalStatus[row.status]} /> },
              {
                header: 'Gửi lúc / hạn',
                hideOnMobile: true,
                cell: (row) => (
                  <>
                    <span className={row.overdue ? 'font-semibold text-danger' : undefined}>
                      {row.submittedAt ? formatDateTime(row.submittedAt) : '—'}
                      {row.dueAt ? ` · hạn ${formatDateTime(row.dueAt)}` : ''}
                    </span>
                    {/* An overdue request stays open on purpose: the association is suspended until it sends the
                        documents and the platform approves them. */}
                    {row.overdue && row.tenantStatus === 'SUSPENDED' ? (
                      <span className="mt-0.5 block text-caption text-fg-secondary">
                        Quá hạn · hiệp hội đang tạm đình chỉ đến khi được duyệt
                      </span>
                    ) : null}
                  </>
                ),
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
      </ListPanel>
    </ManagementWorkspace>
  );
}
