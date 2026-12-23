import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import {
  DataTable,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  ReviewWait,
  StatusBadge,
} from '@/shared/ui';
import { FilterTabs, ListPanel } from '@/shared/ui/ListToolbar';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  platformErrorMessage,
  proposedFields,
  tenantChangeApi,
  tenantChangeStatus,
  type TenantChangeRequestView,
} from '@/features/platform';
import { platformPaths } from '../platformPaths';

type Status = keyof typeof tenantChangeStatus;
type Filter = 'SUBMITTED' | 'REVIEW_OVERDUE' | 'NEED_MORE_INFO' | 'APPROVED' | 'REJECTED' | 'ALL';

/** Sent back for more information: waiting on the association again, after it had submitted once. */
const sentBack = (view: TenantChangeRequestView) =>
  view.request.status === 'AWAITING_TENANT' && view.request.submittedAt !== null;

const ALL_GROUPS: readonly Status[] = ['SUBMITTED', 'AWAITING_TENANT', 'APPROVED', 'REJECTED'];

/**
 * The platform queue filters one status at a time (none means "submitted"). An unsent draft is the
 * association's own and is never listed; "all" joins the groups: waiting for the platform first, the longest wait on
 * top, then the rest, most recently updated first.
 */
async function loadQueue(filter: Filter, signal: AbortSignal) {
  if (filter === 'NEED_MORE_INFO')
    return (await tenantChangeApi.queue(null, 'AWAITING_TENANT', signal)).filter(sentBack);
  if (filter === 'REVIEW_OVERDUE') return tenantChangeApi.queue(null, 'SUBMITTED', signal, true);
  if (filter !== 'ALL') return tenantChangeApi.queue(null, filter, signal);
  const groups = await Promise.all(
    ALL_GROUPS.map((status) => tenantChangeApi.queue(null, status, signal)),
  );
  // The service already sorts what waits for the platform.
  const [waiting = [], ...rest] = groups;
  const others = rest
    .flat()
    .filter((view) => view.request.status !== 'AWAITING_TENANT' || sentBack(view))
    .sort((a, b) => b.request.updatedAt.localeCompare(a.request.updatedAt));
  return [...waiting, ...others];
}

/** `/admin/association-change-requests`: changes to associations' verified information. */
export function TenantChangeRequestsPage() {
  const [filter, setFilter] = useState<Filter>('SUBMITTED');
  const loader = useCallback((signal: AbortSignal) => loadQueue(filter, signal), [filter]);
  const queue = useAsyncResource(loader);
  const navigate = useNavigate();
  const reviewUrl = (view: TenantChangeRequestView) =>
    `${platformPaths.tenant(view.request.tenantId)}?tab=changes`;
  const nameOf = (view: TenantChangeRequestView) => view.tenantName ?? view.current.displayName;
  return (
    <ManagementWorkspace
      category="Hiệp hội"
      icon="association"
      header={
        <PageHeader
          title="Thay đổi thông tin hiệp hội"
          description="Thông tin đã xác minh (tên, mã số thuế, liên hệ, địa chỉ) chỉ đổi sau khi bạn duyệt."
        />
      }
    >
      <ListPanel label="Yêu cầu thay đổi thông tin">
        <FilterTabs
          label="Trạng thái yêu cầu"
          value={filter}
          options={[
            ['SUBMITTED', 'Chờ duyệt'],
            ['REVIEW_OVERDUE', 'Quá hạn duyệt'],
            ['NEED_MORE_INFO', 'Cần bổ sung'],
            ['APPROVED', 'Đã duyệt'],
            ['REJECTED', 'Bị từ chối'],
            ['ALL', 'Tất cả'],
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
          <p className="px-4 py-8 text-center text-sm text-fg-secondary">
            {filter === 'SUBMITTED'
              ? 'Không có yêu cầu nào đang chờ duyệt.'
              : filter === 'REVIEW_OVERDUE'
                ? 'Không có yêu cầu nào chờ trên 7 ngày.'
                : 'Không có yêu cầu nào.'}
          </p>
        ) : (
          <DataTable<TenantChangeRequestView>
            caption="Yêu cầu thay đổi thông tin hiệp hội"
            rows={queue.data}
            rowKey={(view) => view.request.requestId}
            onRowClick={(view) => navigate(reviewUrl(view))}
            columns={[
              {
                header: 'Hiệp hội',
                cell: (view) => (
                  <Link className="font-medium text-primary hover:underline" to={reviewUrl(view)}>
                    {nameOf(view)}
                  </Link>
                ),
              },
              {
                header: 'Nội dung thay đổi',
                hideOnMobile: true,
                cell: (view) => (
                  <span className="flex flex-wrap gap-1.5">
                    {proposedFields(view.request).map((field) => (
                      <span
                        key={field.key}
                        className="rounded-pill bg-subtle px-2 py-0.5 text-caption font-medium text-fg-secondary"
                      >
                        {field.label}
                      </span>
                    ))}
                  </span>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (view) =>
                  sentBack(view) ? (
                    <StatusBadge label="Cần bổ sung" tone="warning" />
                  ) : (
                    <StatusBadge {...tenantChangeStatus[view.request.status]} />
                  ),
              },
              {
                header: 'Gửi lúc',
                hideOnMobile: true,
                cell: (view) => (
                  <>
                    {formatDateTime(view.request.submittedAt) ?? '—'}
                    {view.request.status === 'SUBMITTED' ? (
                      <ReviewWait submittedAt={view.request.submittedAt} />
                    ) : null}
                  </>
                ),
              },
            ]}
          />
        )}
      </ListPanel>
    </ManagementWorkspace>
  );
}
