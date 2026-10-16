import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  DetailList,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import { SupportConversation } from '../components/SupportConversation';
import type { SupportRequestListItem } from '../model/contracts';
import { supportStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';
const PAGE_SIZE = 20;
/** `/admin/support-requests`: support requests from every tenant. */
export function SupportQueuePage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminSupportRequests({ page, pageSize: PAGE_SIZE }, signal),
    [page],
  );
  const requests = useAsyncResource(loader);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Yêu cầu hỗ trợ"
        description="Yêu cầu hỗ trợ do các hiệp hội gửi tới Quản trị nền tảng."
      />
      <Panel title="Danh sách yêu cầu" flush>
        {requests.status === 'error' && !requests.data ? (
          <ErrorBlock
            error={requests.error}
            message={platformErrorMessage(requests.error)}
            onRetry={requests.reload}
          />
        ) : !requests.data ? (
          <LoadingBlock />
        ) : requests.data.items.length === 0 ? (
          <EmptyBlock icon="help" title="Chưa có yêu cầu hỗ trợ nào" />
        ) : (
          <>
            <DataTable<SupportRequestListItem>
              caption="Yêu cầu hỗ trợ"
              rows={requests.data.items}
              rowKey={(row) => row.supportRequestId}
              columns={[
                {
                  header: 'Yêu cầu',
                  cell: (row) => (
                    <div>
                      <Link
                        to={platformPaths.supportRequest(row.supportRequestId)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {row.subject}
                      </Link>
                      <p className="text-caption text-fg-secondary">{row.category}</p>
                    </div>
                  ),
                },
                {
                  header: 'Người gửi',
                  hideOnMobile: true,
                  cell: (row) => (
                    <Requester tenantId={row.tenantId} companyId={row.requesterCompanyId} />
                  ),
                },
                {
                  header: 'Gửi lúc',
                  hideOnMobile: true,
                  cell: (row) => formatDateTime(row.createdAt),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...supportStatus(row.status)} />,
                },
              ]}
            />
            <Pagination
              page={requests.data.page}
              totalPages={requests.data.totalPages}
              totalCount={requests.data.totalCount}
              disabled={requests.status === 'loading'}
              onPageChange={setPage}
            />
          </>
        )}
      </Panel>
    </div>
  );
}

/** Who asked: an association (AA channel) or a company (business owner channel). */
function Requester({
  tenantId,
  companyId,
}: {
  tenantId: string | null;
  companyId?: string | null;
}) {
  if (tenantId)
    return (
      <Link to={platformPaths.tenant(tenantId)} className="text-primary hover:underline">
        <EntityName kind="tenant" id={tenantId} />
      </Link>
    );
  if (companyId)
    return (
      <Link
        to={`/admin/companies/${encodeURIComponent(companyId)}`}
        className="text-primary hover:underline"
      >
        <EntityName kind="company" id={companyId} />
      </Link>
    );
  return <span>—</span>;
}

export function SupportDetailPage() {
  const { id = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminSupportRequest(id, signal),
    [id],
  );
  const request = useAsyncResource(loader);
  const action = useResourceAction(request.reload);
  const data = request.data;
  if (request.status === 'error' && !data)
    return <ErrorBlock error={request.error} onRetry={request.reload} />;
  if (!data) return <LoadingBlock />;
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title={data.subject}
        meta={<StatusBadge {...supportStatus(data.status)} />}
        breadcrumbs={[
          { label: 'Yêu cầu hỗ trợ', to: platformPaths.support },
          { label: data.subject },
        ]}
        actions={
          data.status === 'OPEN' ? (
            <Button
              loading={action.pending}
              onClick={() =>
                void action.execute(
                  (signal) => platformApi.supportTransition(id, 'start', signal),
                  {
                    success: 'Đã tiếp nhận yêu cầu.',
                    onSuccess: (value) => request.setData(() => value),
                    reloadOnSuccess: false,
                  },
                )
              }
            >
              Tiếp nhận
            </Button>
          ) : null
        }
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel title="Nội dung yêu cầu">
        <DetailList
          items={[
            { label: 'Phân loại', value: data.category },
            {
              label: data.tenantId ? 'Hiệp hội' : 'Doanh nghiệp',
              value: <Requester tenantId={data.tenantId} companyId={data.requesterCompanyId} />,
            },
            { label: 'Gửi lúc', value: formatDateTime(data.createdAt) },
            {
              label: 'Mô tả',
              value: <span className="whitespace-pre-line">{data.description}</span>,
              wide: true,
            },
          ]}
        />
      </Panel>
      <SupportConversation
        key={id}
        data={data}
        onChange={(value) => request.setData(() => value)}
        onRefresh={request.reload}
      />
    </div>
  );
}
