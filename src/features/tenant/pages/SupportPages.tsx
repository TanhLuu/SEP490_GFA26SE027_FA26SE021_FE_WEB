import { useMemo } from 'react';
import { useAuth } from '@/core/auth';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  SupportRequestDetail,
  SupportRequestList,
  type SupportOwner,
} from '@/features/platform/components/SupportWorkspace';
import { PageHeader } from '@/shared/ui';
import { useTenantPermission } from '../model/useTenantPermission';
import { WithTenant } from '../components/WorkspaceStates';
import { tenantPaths } from '../tenantPaths';

function SupportList({ tenantId, received }: { tenantId: string; received: boolean }) {
  const canCreate = useTenantPermission('TENANT_SUPPORT_CREATE');
  const owner = useMemo<SupportOwner>(
    () => ({ kind: received ? 'inbox' : 'tenant', id: tenantId }),
    [tenantId, received],
  );
  return (
    <SupportRequestList
      owner={owner}
      canCreate={!received && canCreate}
      requestPath={
        received
          ? (id) => `/association/support/inbox/${encodeURIComponent(id)}`
          : tenantPaths.supportRequest
      }
    />
  );
}

/** `/association/support`: the tenant's support requests to Platform administration. */
export function TenantSupportPage() {
  const [query] = useSearchParams();
  const { accessContext } = useAuth();
  const canReceive =
    accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  const received = canReceive && query.get('tab') === 'received';
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Hỗ trợ"
        description="Xử lý yêu cầu từ doanh nghiệp hoặc liên hệ quản trị nền tảng BizConnect."
      />
      <nav aria-label="Loại yêu cầu hỗ trợ" className="flex flex-wrap gap-3">
        <Link
          aria-current={!received ? 'page' : undefined}
          className="rounded-xl border border-border px-4 py-3 font-semibold aria-[current=page]:bg-primary-subtle"
          to="/association/support"
        >
          Gửi BizConnect
        </Link>
        {canReceive ? (
          <Link
            aria-current={received ? 'page' : undefined}
            className="rounded-xl border border-border px-4 py-3 font-semibold aria-[current=page]:bg-primary-subtle"
            to="/association/support?tab=received"
          >
            Yêu cầu từ doanh nghiệp
          </Link>
        ) : null}
      </nav>
      <WithTenant>
        {(tenantId) => (
          <SupportList key={`${tenantId}-${received}`} tenantId={tenantId} received={received} />
        )}
      </WithTenant>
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

function ReceivedSupportDetail({ tenantId, requestId }: { tenantId: string; requestId: string }) {
  const owner = useMemo<SupportOwner>(() => ({ kind: 'inbox', id: tenantId }), [tenantId]);
  const canReply = useTenantPermission('TENANT_SUPPORT_CREATE');
  return (
    <SupportRequestDetail
      owner={owner}
      requestId={requestId}
      canCancel={false}
      canReply={canReply}
      listPath="/association/support?tab=received"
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
