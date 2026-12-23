import { useCallback, useMemo } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import {
  supportApi,
  SupportConversation,
  SupportRequestList,
  type SupportOwner,
} from '@/features/support';
import {
  DetailList,
  DetailHeader,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { EntityName } from '@/features/directory';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformErrorMessage, supportStatus } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useTenantPermission } from '../model/useTenantPermission';
import { WithTenant } from '../components/WorkspaceStates';
import { tenantPaths } from '../tenantPaths';

function SupportList({
  tenantId,
  received,
  showList,
  openRequestId,
  onOpenRequest,
}: {
  tenantId: string;
  received: boolean;
  showList: boolean;
  openRequestId?: string | null;
  onOpenRequest?: (requestId: string | null) => void;
}) {
  const canCreate = useTenantPermission('TENANT_SUPPORT_CREATE');
  const owner = useMemo<SupportOwner>(
    () => ({ kind: received ? 'inbox' : 'tenant', id: tenantId }),
    [tenantId, received],
  );
  return (
    <SupportRequestList
      owner={owner}
      canCreate={!received && !showList && canCreate}
      canReply={canCreate}
      showList={showList}
      openRequestId={openRequestId}
      onOpenRequest={onOpenRequest}
      requestPath={
        received
          ? (id) => `/association/support/inbox/${encodeURIComponent(id)}`
          : () => `${tenantPaths.support}?tab=sent`
      }
    />
  );
}

/** `/association/support`: send, follow and answer support requests; each section is a sidebar entry. */
export function TenantSupportPage() {
  const [query, setQuery] = useSearchParams();
  // The admin, or staff granted the support permission, answers requests from member businesses.
  const canReceive = useTenantPermission('TENANT_SUPPORT_READ');
  const tab = query.get('tab');
  const received = canReceive && tab === 'received';
  const sent = tab === 'sent';
  const showList = received || sent;
  return (
    <ManagementWorkspace
      category="Hỗ trợ"
      icon="help"
      header={
        <PageHeader
          title={received ? 'Yêu cầu từ doanh nghiệp' : sent ? 'Yêu cầu đã gửi' : 'Gửi yêu cầu'}
          description={
            received
              ? 'Yêu cầu hỗ trợ doanh nghiệp hội viên gửi tới hiệp hội.'
              : 'Liên hệ quản trị nền tảng BizConnect khi cần hỗ trợ.'
          }
        />
      }
    >
      <WithTenant>
        {(tenantId) => (
          <SupportList
            key={`${tenantId}-${received}-${showList}`}
            tenantId={tenantId}
            received={received}
            showList={showList}
            openRequestId={sent ? query.get('request') : null}
            onOpenRequest={
              sent
                ? (id) => setQuery(id ? { tab: 'sent', request: id } : { tab: 'sent' })
                : undefined
            }
          />
        )}
      </WithTenant>
    </ManagementWorkspace>
  );
}

/** `/association/support/:requestId` (notifications link here): opens that request on the sent list. */
export function SentSupportRedirect() {
  const { requestId = '' } = useParams();
  return (
    <Navigate
      to={`${tenantPaths.support}?tab=sent&request=${encodeURIComponent(requestId)}`}
      replace
    />
  );
}

function ReceivedSupportDetail({ tenantId, requestId }: { tenantId: string; requestId: string }) {
  const canReply = useTenantPermission('TENANT_SUPPORT_CREATE');
  const loader = useCallback(
    (signal: AbortSignal) => supportApi.associationSupportRequest(tenantId, requestId, signal),
    [tenantId, requestId],
  );
  const request = useAsyncResource(loader);
  const data = request.data;

  if (request.status === 'error' && !data) {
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
  if (!data) return <LoadingBlock />;

  return (
    <ManagementWorkspace
      className="sa-support-detail"
      category="Xử lý yêu cầu"
      icon="help"
      contextFirstOnMobile
      header={
        <DetailHeader
          back={{ to: '/association/support?tab=received', label: 'Yêu cầu từ doanh nghiệp' }}
          title={data.subject}
          status={<StatusBadge {...supportStatus(data.status)} />}
          meta={`Gửi lúc: ${formatDateTime(data.createdAt)}`}
        />
      }
      aside={
        <Panel title="Nội dung yêu cầu">
          <DetailList
            items={[
              {
                label: 'Doanh nghiệp gửi',
                value: <EntityName kind="company" id={data.requesterCompanyId} />,
              },
              { label: 'Gửi lúc', value: formatDateTime(data.createdAt) },
              ...(data.resolvedAt
                ? [{ label: 'Giải quyết lúc', value: formatDateTime(data.resolvedAt) }]
                : []),
              {
                label: 'Mô tả',
                value: <span className="whitespace-pre-line">{data.description}</span>,
                wide: true,
              },
            ]}
          />
        </Panel>
      }
    >
      <div className="sa-support-conversation">
        <SupportConversation
          key={requestId}
          data={data}
          inboxTenantId={tenantId}
          canWrite={canReply}
          onRefresh={request.reload}
          onChange={(value) => request.setData(() => value)}
        />
      </div>
    </ManagementWorkspace>
  );
}

export function AssociationReceivedSupportPage() {
  const { requestId = '' } = useParams();
  return (
    <WithTenant>
      {(tenantId) => <ReceivedSupportDetail tenantId={tenantId} requestId={requestId} />}
    </WithTenant>
  );
}
