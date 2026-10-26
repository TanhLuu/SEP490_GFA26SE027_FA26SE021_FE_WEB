import { SupportCreateForm } from './SupportCreateForm';
import { SupportRelatedContext } from './SupportRelatedContext';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  ConfirmDialog,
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
import type { SupportRequestListItem } from '../model/contracts';
import { supportStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';
import { SupportConversation } from './SupportConversation';

/** Who asks the platform: an association (AA channel) or a company (business owner channel). */
export type SupportOwner =
  { kind: 'tenant'; id: string } | { kind: 'company'; id: string } | { kind: 'inbox'; id: string };

const api = {
  list: (owner: SupportOwner, page: number, signal: AbortSignal) =>
    owner.kind === 'inbox'
      ? platformApi.associationSupportInbox(owner.id, { page, pageSize: 10 }, signal)
      : owner.kind === 'tenant'
        ? platformApi.tenantSupportRequests(owner.id, { page, pageSize: 10 }, signal)
        : platformApi.companySupportRequests(owner.id, { page, pageSize: 10 }, signal),
  get: (owner: SupportOwner, requestId: string, signal: AbortSignal) =>
    owner.kind === 'inbox'
      ? platformApi.associationSupportRequest(owner.id, requestId, signal)
      : owner.kind === 'tenant'
        ? platformApi.tenantSupportRequest(owner.id, requestId, signal)
        : platformApi.companySupportRequest(owner.id, requestId, signal),
  cancel: (owner: SupportOwner, requestId: string, signal: AbortSignal) =>
    owner.kind === 'tenant'
      ? platformApi.cancelSupportRequest(owner.id, requestId, signal)
      : platformApi.cancelCompanySupportRequest(owner.id, requestId, signal),
};

export function SupportRequestList({
  owner,
  canCreate,
  requestPath,
}: {
  owner: SupportOwner;
  canCreate: boolean;
  requestPath: (requestId: string) => string;
}) {
  const [page, setPage] = useState(1);
  const loader = useCallback((signal: AbortSignal) => api.list(owner, page, signal), [owner, page]);
  const requests = useAsyncResource(loader);

  return (
    <>
      {canCreate && owner.kind !== 'inbox' ? (
        <SupportCreateForm owner={owner} requestPath={requestPath} onCreated={requests.reload} />
      ) : null}
      <Panel title={owner.kind === 'inbox' ? 'Yêu cầu từ doanh nghiệp' : 'Yêu cầu đã gửi'} flush>
        {requests.status === 'error' && !requests.data ? (
          <ErrorBlock
            error={requests.error}
            message={platformErrorMessage(requests.error)}
            onRetry={requests.reload}
          />
        ) : !requests.data ? (
          <LoadingBlock rows={2} />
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
                        to={requestPath(row.supportRequestId)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {row.subject}
                      </Link>
                      <p className="text-caption text-fg-secondary">
                        {row.categoryLabel ?? row.category}
                      </p>
                      {owner.kind === 'company' ? (
                        <p className="text-caption text-fg-secondary">
                          Nơi nhận:{' '}
                          {row.recipientTenantId ? row.recipientName || 'Hiệp hội' : 'BizConnect'}
                        </p>
                      ) : null}
                    </div>
                  ),
                },
                ...(owner.kind === 'inbox'
                  ? [
                      {
                        header: 'Doanh nghiệp gửi',
                        cell: (row: SupportRequestListItem) => (
                          <EntityName kind="company" id={row.requesterCompanyId} />
                        ),
                      },
                    ]
                  : []),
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
            {requests.data.totalPages > 1 ? (
              <Pagination
                page={requests.data.page}
                totalPages={requests.data.totalPages}
                totalCount={requests.data.totalCount}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </Panel>
    </>
  );
}

export function SupportRequestDetail({
  owner,
  requestId,
  canCancel,
  canReply,
  listPath,
}: {
  owner: SupportOwner;
  requestId: string;
  canCancel: boolean;
  canReply: boolean;
  listPath: string;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => api.get(owner, requestId, signal),
    [owner, requestId],
  );
  const request = useAsyncResource(loader);
  const action = useResourceAction(request.reload);
  const [confirming, setConfirming] = useState(false);

  if (request.status === 'error' && !request.data) {
    return (
      <Panel flush>
        <ErrorBlock
          error={request.error}
          message={platformErrorMessage(request.error, { notFound: 'Không tìm thấy yêu cầu.' })}
          onRetry={request.reload}
        />
      </Panel>
    );
  }
  if (!request.data) return <LoadingBlock />;
  const data = request.data;

  async function cancel() {
    if (!canCancel) return;
    await action.execute((signal) => api.cancel(owner, requestId, signal), {
      success: 'Đã hủy yêu cầu.',
      onSuccess: (value) => request.setData(() => value),
      reloadOnSuccess: false,
    });
    setConfirming(false);
  }

  return (
    <>
      <PageHeader
        title={data.subject}
        meta={<StatusBadge {...supportStatus(data.status)} />}
        breadcrumbs={[{ label: 'Hỗ trợ', to: listPath }, { label: data.subject }]}
        actions={
          canCancel && data.status === 'OPEN' ? (
            <Button variant="outline" onClick={() => setConfirming(true)}>
              Hủy yêu cầu
            </Button>
          ) : null
        }
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel title="Nội dung">
        <DetailList
          items={[
            ...(owner.kind === 'inbox'
              ? [
                  {
                    label: 'Doanh nghiệp gửi',
                    value: <EntityName kind="company" id={data.requesterCompanyId} />,
                  },
                ]
              : []),
            {
              label: 'Nơi nhận',
              value: data.recipientTenantId
                ? data.recipientName || 'Hiệp hội'
                : 'BizConnect — Quản trị nền tảng',
            },
            { label: 'Phân loại', value: data.categoryLabel ?? data.category },
            { label: 'Gửi lúc', value: formatDateTime(data.createdAt) },
            { label: 'Giải quyết lúc', value: formatDateTime(data.resolvedAt) },
            {
              label: 'Mô tả',
              value: <span className="whitespace-pre-line">{data.description}</span>,
              wide: true,
            },
          ]}
        />
      </Panel>
      {owner.kind === 'inbox' ? (
        <SupportRelatedContext requestId={requestId} inboxTenantId={owner.id} />
      ) : null}
      <SupportConversation
        key={requestId}
        data={data}
        tenantId={owner.kind === 'tenant' ? owner.id : undefined}
        companyId={owner.kind === 'company' ? owner.id : undefined}
        inboxTenantId={owner.kind === 'inbox' ? owner.id : undefined}
        canWrite={canReply}
        onChange={(value) =>
          request.setData((previous) => ({
            ...value,
            recipientName: value.recipientName ?? previous?.recipientName,
          }))
        }
        onRefresh={request.reload}
      />
      <ConfirmDialog
        open={confirming}
        title="Hủy yêu cầu hỗ trợ?"
        description={`Yêu cầu “${data.subject}” sẽ bị hủy và không được xử lý tiếp.`}
        confirmLabel="Hủy yêu cầu"
        cancelLabel="Giữ lại"
        busy={action.pending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void cancel()}
      />
    </>
  );
}
