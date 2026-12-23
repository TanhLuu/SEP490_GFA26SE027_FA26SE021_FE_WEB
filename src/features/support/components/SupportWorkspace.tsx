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
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { SupportRequestListItem } from '@/features/platform';
import { supportStatus, platformErrorMessage } from '@/features/platform';
import { SupportConversation } from './SupportConversation';
import { LatestReply } from './LatestReply';

/** Who handles the request: the asking association (AA channel) or the receiving association's inbox. */
export type SupportOwner = { kind: 'tenant'; id: string } | { kind: 'inbox'; id: string };

const listRequests = (owner: SupportOwner, page: number, signal: AbortSignal) =>
  owner.kind === 'inbox'
    ? supportApi.associationSupportInbox(owner.id, { page, pageSize: 10 }, signal)
    : supportApi.tenantSupportRequests(owner.id, { page, pageSize: 10 }, signal);

export function SupportRequestList({
  owner,
  canCreate,
  requestPath,
  showList = true,
  canReply = true,
  openRequestId = null,
  onOpenRequest,
}: {
  owner: SupportOwner;
  canCreate: boolean;
  requestPath: (requestId: string) => string;
  showList?: boolean;
  canReply?: boolean;
  /** Sent requests open in a dialog; the page keeps which one in its address, so a link can open it. */
  openRequestId?: string | null;
  onOpenRequest?: (requestId: string | null) => void;
}) {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => listRequests(owner, page, signal),
    [owner, page],
  );
  const requests = useAsyncResource(loader);
  const navigate = useNavigate();
  const openRequest = (requestId: string) =>
    onOpenRequest ? onOpenRequest(requestId) : void navigate(requestPath(requestId));
  // Closing a request refreshes the list: a reply sent in the dialog changes whose turn it is.
  function closeRequest() {
    onOpenRequest?.(null);
    requests.reload();
  }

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
                onRowClick={(row) => openRequest(row.supportRequestId)}
                columns={[
                  {
                    header: 'Yêu cầu',
                    cell: (row) => (
                      <div>
                        {onOpenRequest ? (
                          <span className="font-semibold text-fg">{row.subject}</span>
                        ) : (
                          <Link
                            to={requestPath(row.supportRequestId)}
                            className="font-semibold text-fg hover:text-primary"
                          >
                            {row.subject}
                          </Link>
                        )}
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
                    header: 'Phản hồi gần nhất',
                    cell: (row) => <LatestReply row={row} received={owner.kind === 'inbox'} />,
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
                        onClick={() => openRequest(row.supportRequestId)}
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
      {openRequestId ? (
        <SentRequestDialog
          key={openRequestId}
          tenantId={owner.id}
          requestId={openRequestId}
          canReply={canReply}
          onClose={closeRequest}
        />
      ) : null}
    </>
  );
}

/** One request the association sent, with its conversation; the reply button sits in the dialog footer. */
function SentRequestDialog({
  tenantId,
  requestId,
  canReply,
  onClose,
}: {
  tenantId: string;
  requestId: string;
  canReply: boolean;
  onClose: () => void;
}) {
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const replyFormId = `support-reply-form-${requestId}`;
  const loader = useCallback(
    (signal: AbortSignal) => supportApi.tenantSupportRequest(tenantId, requestId, signal),
    [tenantId, requestId],
  );
  const request = useAsyncResource(loader);
  const data = request.data;

  return (
    <FormDialog
      open
      size="xl"
      title={data?.subject ?? 'Yêu cầu hỗ trợ'}
      description="Chi tiết và trao đổi của yêu cầu hỗ trợ đã gửi."
      busy={replyBusy}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={replyBusy} onClick={onClose}>
            Đóng
          </Button>
          {replyOpen ? (
            <Button type="submit" form={replyFormId} loading={replyBusy} disabled={!canReply}>
              Gửi phản hồi
            </Button>
          ) : null}
        </div>
      }
    >
      {data ? (
        <div className="flex flex-col gap-4">
          <Panel title="Nội dung">
            <DetailList
              items={[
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
            data={data}
            tenantId={tenantId}
            canWrite={canReply}
            replyFormId={replyFormId}
            onBusyChange={setReplyBusy}
            onComposeChange={setReplyOpen}
            onRefresh={request.reload}
            onChange={(value) =>
              request.setData((previous) => ({
                ...value,
                recipientName: value.recipientName ?? previous?.recipientName,
              }))
            }
          />
        </div>
      ) : request.status === 'error' ? (
        <ErrorBlock
          error={request.error}
          message={platformErrorMessage(request.error, { notFound: 'Không tìm thấy yêu cầu.' })}
          onRetry={request.reload}
        />
      ) : (
        <LoadingBlock />
      )}
    </FormDialog>
  );
}
