import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { platformApi } from '@/features/platform/api/platformApi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { buttonClassName, DataTable, Pagination, Panel, StatusBadge } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDate } from '@/shared/utils/formatMoney';
import { aiApi, aiError } from '../model/contracts';
import { tenantStatus, subscriptionStatus } from '@/features/platform/model/labels';

const number = (n: number | null) => (n === null ? 'Chưa có số liệu' : n.toLocaleString('vi-VN'));

export function AiStatisticsContent() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
  );
  const tenants = useAsyncResource(loader);
  const stats = useAsyncResource(aiApi.statistics);

  return (
    <div className="space-y-6">
      <ResourceStatus {...stats} errorMessage={aiError} />
      {stats.data ? (
        <Panel title="Sử dụng mô hình">
          <DataTable
            caption="Yêu cầu theo mô hình"
            rows={stats.data.models}
            rowKey={(r) => `${r.providerCode}/${r.modelCode}`}
            columns={[
              { header: 'Mô hình', cell: (r) => `${r.providerCode} / ${r.modelCode}` },
              { header: 'Yêu cầu', cell: (r) => number(r.requests) },
              { header: 'Thành công', cell: (r) => number(r.succeeded) },
              { header: 'Lỗi', cell: (r) => number(r.failed) },
            ]}
          />
        </Panel>
      ) : null}

      <ResourceStatus {...tenants} errorMessage={aiError} />
      {tenants.data ? (
        <Panel title="Hiệp hội">
          <DataTable
            caption="Sử dụng theo hiệp hội"
            rows={tenants.data.items}
            rowKey={(r) => r.tenantId}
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
                header: 'Thao tác',
                cell: (r) => (
                  <Link
                    className={buttonClassName('outline')}
                    to={`/admin/ai/statistics/${r.tenantId}`}
                  >
                    Chi tiết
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
    </div>
  );
}
