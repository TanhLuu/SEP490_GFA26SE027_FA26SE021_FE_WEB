import { useMemo } from 'react';
import { useAuth } from '@/core/auth';
import { Link, useParams, useSearchParams } from 'react-router';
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

/** `/association/support`: the tenant's support requests to Platform administration. */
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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-2 sm:px-6">
      <PageHeader
        title="Hỗ trợ"
        description="Xử lý yêu cầu từ doanh nghiệp hoặc liên hệ quản trị nền tảng BizConnect."
      />
      <nav
        role="tablist"
        aria-label="Loại yêu cầu hỗ trợ"
        className="flex flex-wrap items-center gap-2 border-b border-border px-1"
      >
        <Link
          role="tab"
          aria-selected={!received && !sent}
          aria-current={!received && !sent ? 'page' : undefined}
          className={`rounded-full border px-5 py-2.5 text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${!received && !sent ? 'border-primary bg-primary-subtle text-primary' : 'border-transparent text-fg-secondary hover:bg-subtle hover:text-fg'}`}
          to="/association/support"
        >
          Gửi yêu cầu
        </Link>
        <Link
          role="tab"
          aria-selected={sent}
          aria-current={sent ? 'page' : undefined}
          className={`rounded-full border px-5 py-2.5 text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${sent ? 'border-primary bg-primary-subtle text-primary' : 'border-transparent text-fg-secondary hover:bg-subtle hover:text-fg'}`}
          to="/association/support?tab=sent"
        >
          Yêu cầu đã gửi
        </Link>
        {canReceive ? (
          <Link
            role="tab"
            aria-selected={received}
            aria-current={received ? 'page' : undefined}
            className={`rounded-full border px-5 py-2.5 text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${received ? 'border-primary bg-primary-subtle text-primary' : 'border-transparent text-fg-secondary hover:bg-subtle hover:text-fg'}`}
            to="/association/support?tab=received"
          >
            Yêu cầu từ doanh nghiệp
          </Link>
        ) : null}
      </nav>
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
