import { useMemo } from 'react';
import { useAuth } from '@/core/auth';
import { useParams, useSearchParams } from 'react-router';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { SupportRequestDetail, SupportRequestList, type SupportOwner } from '@/features/support';
import { PageHeader } from '@/shared/ui';
import { useTenantPermission } from '../model/useTenantPermission';
import { WithTenant } from '../components/WorkspaceStates';
import { tenantPaths } from '../tenantPaths';

function SupportList({
  tenantId,
  received,
  showList,
  detailsInModal,
}: {
  tenantId: string;
  received: boolean;
  showList: boolean;
  detailsInModal: boolean;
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
      detailsInModal={detailsInModal}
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
  const [query] = useSearchParams();
  const { accessContext } = useAuth();
  const canReceive =
    accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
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
            detailsInModal={sent}
          />
        )}
      </WithTenant>
    </ManagementWorkspace>
  );
}

function ReceivedSupportDetail({ tenantId, requestId }: { tenantId: string; requestId: string }) {
  const owner = useMemo<SupportOwner>(() => ({ kind: 'inbox', id: tenantId }), [tenantId]);
  const canReply = useTenantPermission('TENANT_SUPPORT_CREATE');
  return (
    <SupportRequestDetail
      owner={owner}
      requestId={requestId}
      canReply={canReply}
      listPath="/association/support?tab=received"
      showBreadcrumbs={false}
    />
  );
}
export function AssociationReceivedSupportPage() {
  const { requestId = '' } = useParams();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <WithTenant>
        {(tenantId) => <ReceivedSupportDetail tenantId={tenantId} requestId={requestId} />}
      </WithTenant>
    </div>
  );
}
