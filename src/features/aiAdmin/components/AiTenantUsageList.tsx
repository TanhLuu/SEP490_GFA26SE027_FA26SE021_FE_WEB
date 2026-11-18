import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Icon, DataTable, Pagination, Panel, StatusBadge } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDate } from '@/shared/utils/formatMoney';
import {
  platformApi,
  subscriptionStatus,
  tenantStatus,
  platformErrorMessage,
} from '@/features/platform';

/** Associations listed on the AI statistics tab, each linking to its own AI usage. */
export function AiTenantUsageList() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
  );
  const tenants = useAsyncResource(loader);
  return (
    <>
      <ResourceStatus {...tenants} errorMessage={platformErrorMessage} />
      {tenants.data ? (
        <Panel title="Hiệp hội">
          <DataTable
            caption="Sử dụng theo hiệp hội"
            rows={tenants.data.items}
            rowKey={(r) => r.tenantId}
            rowHref={(r) => `/admin/ai/statistics/${r.tenantId}`}
            columns={[
              {
                header: 'Hiệp hội',
                cell: (r) => (
                  <div className="min-w-0">
                    <Link
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                      to={`/admin/ai/statistics/${r.tenantId}`}
                    >
                      {r.legalName}
                    </Link>
                    <div className="text-caption text-fg-muted">{r.tenantCode}</div>
                  </div>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (r) => <StatusBadge {...tenantStatus(r.status)} />,
              },
              {
                header: 'Gói hiện tại',
                cell: (r) =>
                  r.currentSubscription ? (
                    <div>
                      <div>{subscriptionStatus(r.currentSubscription.status).label}</div>
                      <div className="text-caption text-fg-muted">
                        Đến {formatDate(r.currentSubscription.endsAt) ?? '—'}
                      </div>
                    </div>
                  ) : (
                    <span className="text-fg-muted">Chưa có gói</span>
                  ),
              },
              {
                header: '',
                align: 'right',
                cell: (r) => (
                  <Link
                    className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                    aria-label={`Xem sử dụng AI của ${r.legalName}`}
                    to={`/admin/ai/statistics/${r.tenantId}`}
                  >
                    <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                  </Link>
                ),
              },
            ]}
          />
          <Pagination
            page={page}
            totalPages={Math.ceil(tenants.data.totalCount / 20)}
            totalCount={tenants.data.totalCount}
            onPageChange={setPage}
          />
        </Panel>
      ) : null}
    </>
  );
}
