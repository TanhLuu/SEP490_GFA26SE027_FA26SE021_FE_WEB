import { useMemo } from 'react';
import { useParams } from 'react-router';
import {
  SupportRequestDetail,
  SupportRequestList,
  type SupportOwner,
} from '@/features/platform/components/SupportWorkspace';
import { PageHeader } from '@/shared/ui';
import { useTenantPermission } from '../model/useTenantPermission';
import { WithTenant } from '../components/WorkspaceStates';
import { tenantPaths } from '../tenantPaths';

function SupportList({ tenantId }: { tenantId: string }) {
  const canCreate = useTenantPermission('TENANT_SUPPORT_CREATE');
  const owner = useMemo<SupportOwner>(() => ({ kind: 'tenant', id: tenantId }), [tenantId]);
  return (
    <SupportRequestList
      owner={owner}
      canCreate={canCreate}
      requestPath={tenantPaths.supportRequest}
    />
  );
}

/** `/association/support`: the tenant's support requests to Platform administration. */
export function TenantSupportPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Hỗ trợ"
        description="Gửi yêu cầu hỗ trợ tới Quản trị nền tảng BizConnect."
      />
      <WithTenant>{(tenantId) => <SupportList tenantId={tenantId} />}</WithTenant>
    </div>
  );
}

function SupportDetail({ tenantId, requestId }: { tenantId: string; requestId: string }) {
  const canCancel = useTenantPermission('TENANT_SUPPORT_CANCEL');
  const canReply = useTenantPermission('TENANT_SUPPORT_CREATE');
  const owner = useMemo<SupportOwner>(() => ({ kind: 'tenant', id: tenantId }), [tenantId]);
  return (
    <SupportRequestDetail
      owner={owner}
      requestId={requestId}
      canCancel={canCancel}
      canReply={canReply}
      listPath={tenantPaths.support}
    />
  );
}

/** `/association/support/:requestId`. */
export function TenantSupportDetailPage() {
  const { requestId = '' } = useParams();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <WithTenant>
        {(tenantId) => <SupportDetail tenantId={tenantId} requestId={requestId} />}
      </WithTenant>
    </div>
  );
}
