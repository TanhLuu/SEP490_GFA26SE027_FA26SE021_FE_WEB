import { supportApi } from '../api/supportApi';
import { SupportCreateForm } from './SupportCreateForm';
import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ListPanel, RowIconButton } from '@/shared/ui/ListToolbar';
import { EntityName } from '@/features/directory';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  DetailList,
  EmptyBlock,
  ErrorBlock,
  FormDialog,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { SupportRequestListItem } from '@/features/platform';
import { supportStatus, platformErrorMessage } from '@/features/platform';
import { SupportConversation } from './SupportConversation';

/** Who asks the platform: an association (AA channel) or a company (business owner channel). */
export type SupportOwner =
  { kind: 'tenant'; id: string } | { kind: 'company'; id: string } | { kind: 'inbox'; id: string };

const api = {
  list: (owner: SupportOwner, page: number, signal: AbortSignal) =>
    owner.kind === 'inbox'
      ? supportApi.associationSupportInbox(owner.id, { page, pageSize: 10 }, signal)
      : owner.kind === 'tenant'
        ? supportApi.tenantSupportRequests(owner.id, { page, pageSize: 10 }, signal)
        : supportApi.companySupportRequests(owner.id, { page, pageSize: 10 }, signal),
  get: (owner: SupportOwner, requestId: string, signal: AbortSignal) =>
    owner.kind === 'inbox'
      ? supportApi.associationSupportRequest(owner.id, requestId, signal)
      : owner.kind === 'tenant'
        ? supportApi.tenantSupportRequest(owner.id, requestId, signal)
        : supportApi.companySupportRequest(owner.id, requestId, signal),
};

export function SupportRequestList({
  owner,
  canCreate,
  requestPath,
  showList = true,
  detailsInModal = false,
  canReply = true,
}: {
  owner: SupportOwner;
  canCreate: boolean;
  requestPath: (requestId: string) => string;
  showList?: boolean;
  detailsInModal?: boolean;
  canReply?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [selectedRequest, setSelectedRequest] = useState<SupportRequestListItem | null>(null);
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const replyFormId = selectedRequest
    ? `support-reply-form-${selectedRequest.supportRequestId}`
    : undefined;
  const loader = useCallback((signal: AbortSignal) => api.list(owner, page, signal), [owner, page]);
  const requests = useAsyncResource(loader);
  const navigate = useNavigate();

  return (
    <>
      {canCreate && owner.kind !== 'inbox' ? (
        <SupportCreateForm owner={owner} requestPath={requestPath} onCreated={requests.reload} />
      ) : null}
      {showList ? (
        <ListPanel label={owner.kind === 'inbox' ? 'Yêu cầu từ doanh nghiệp' : 'Yêu cầu đã gửi'}>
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
                onRowClick={(row) =>
                  detailsInModal
                    ? setSelectedRequest(row)
                    : navigate(requestPath(row.supportRequestId))
                }
                columns={[
                  {
                    header: 'Yêu cầu',
                    cell: (row) => (
                      <div>
                        {detailsInModal ? (
                          <span className="font-semibold text-fg">{row.subject}</span>
                        ) : (
                          <Link
                            to={requestPath(row.supportRequestId)}
                            className="font-semibold text-fg hover:text-primary"
                          >
                            {row.subject}
                          </Link>
                        )}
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
                  {
                    header: '',
                    align: 'right' as const,
                    cell: (row: SupportRequestListItem) => (
                      <RowIconButton
                        icon="chevronRight"
                        label={`Xem yêu cầu ${row.subject}`}
                        onClick={() =>
                          detailsInModal
                            ? setSelectedRequest(row)
                            : navigate(requestPath(row.supportRequestId))
                        }
                      />
                    ),
                  },
                ]}
              />
              <div className="border-t border-border">
                <Pagination
                  page={requests.data.page}
                  totalPages={requests.data.totalPages}
                  totalCount={requests.data.totalCount}
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </ListPanel>
      ) : null}
      {detailsInModal && selectedRequest ? (
        <FormDialog
          open
          size="xl"
          title={selectedRequest.subject}
          description="Chi tiết và trao đổi của yêu cầu hỗ trợ đã gửi."
          busy={replyBusy}
          onClose={() => setSelectedRequest(null)}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={replyBusy}
                onClick={() => setSelectedRequest(null)}
              >
                Đóng
              </Button>
              {selectedRequest.status !== 'RESOLVED' && replyOpen ? (
                <Button type="submit" form={replyFormId} loading={replyBusy} disabled={!canReply}>
                  Gửi phản hồi
                </Button>
              ) : null}
            </div>
          }
        >
          <SupportRequestDetail
            owner={owner}
            requestId={selectedRequest.supportRequestId}
            canReply={canReply}
            listPath="/association/support?tab=sent"
            showBreadcrumbs={false}
            showHeader={false}
            replyFormId={replyFormId}
            onReplyBusyChange={setReplyBusy}
            onReplyOpenChange={setReplyOpen}
          />
        </FormDialog>
      ) : null}
    </>
  );
}

export function SupportRequestDetail({
  owner,
  requestId,
  canReply,
  listPath,
  showBreadcrumbs = true,
  showHeader = true,
  replyFormId,
  onReplyBusyChange,
  onReplyOpenChange,
}: {
  owner: SupportOwner;
  requestId: string;
  canReply: boolean;
  listPath: string;
  showBreadcrumbs?: boolean;
  showHeader?: boolean;
  replyFormId?: string;
  onReplyBusyChange?: (busy: boolean) => void;
  onReplyOpenChange?: (open: boolean) => void;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => api.get(owner, requestId, signal),
    [owner, requestId],
  );
  const request = useAsyncResource(loader);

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

  return (
    <div className="flex flex-col gap-4">
      {showHeader ? (
        <PageHeader
          title={data.subject}
          meta={<StatusBadge {...supportStatus(data.status)} />}
          breadcrumbs={
            showBreadcrumbs
              ? [{ label: 'Hỗ trợ', to: listPath }, { label: data.subject }]
              : undefined
          }
        />
      ) : null}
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
      <SupportConversation
        key={requestId}
        data={data}
        tenantId={owner.kind === 'tenant' ? owner.id : undefined}
        companyId={owner.kind === 'company' ? owner.id : undefined}
        inboxTenantId={owner.kind === 'inbox' ? owner.id : undefined}
        canWrite={canReply}
        replyFormId={replyFormId}
        onBusyChange={onReplyBusyChange}
        onComposeChange={onReplyOpenChange}
        onChange={(value) =>
          request.setData((previous) => ({
            ...value,
            recipientName: value.recipientName ?? previous?.recipientName,
          }))
        }
      />
    </div>
  );
}
